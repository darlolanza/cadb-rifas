-- CADB Rifas · PostgreSQL local autoadministrado (sin Neon/Supabase).
-- Ejecutar una sola vez sobre una base nueva y vacía.
-- Identificadores de administradores internos (sin autenticación externa).
-- Los comprobantes y portadas se guardan en DATA_DIR del VPS, fuera de public/.

-- CLUB DE AMIGOS DEL BASKET — versión inicial
-- Ejecutar sobre base independiente cadb_rifas. No habilita ventas automáticamente.
create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id text primary key,
  created_at timestamptz not null default now()
);
create table if not exists public.club_settings (
  id integer primary key default 1 check (id = 1),
  holder text not null default '', bank_name text not null default '',
  cbu text not null default '', alias text not null default '',
  whatsapp text not null default '', instructions text not null default '',
  updated_at timestamptz not null default now(),
  constraint valid_cbu check (cbu = '' or cbu ~ '^\d{22}$')
);
insert into public.club_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.raffles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  summary text not null,
  description text not null,
  prize text not null,
  image_url text,
  price_cents bigint not null check (price_cents > 0),
  ticket_count integer not null check (ticket_count between 10 and 5000),
  draw_at timestamptz,
  status text not null default 'draft' check (status in ('draft','published','closed')),
  permit_ref text,
  terms text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  raffle_id uuid not null references public.raffles(id) on delete restrict,
  buyer_name text not null,
  buyer_email text not null,
  buyer_phone text not null,
  numbers integer[] not null check (array_length(numbers,1) between 1 and 20),
  amount_cents bigint not null check (amount_cents > 0),
  token_hash text not null unique check (length(token_hash) = 64),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected')),
  receipt_path text,
  bank_snapshot jsonb not null default '{}'::jsonb,
  payment_reference text,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  reviewed_by text references public.admin_users(user_id),
  reviewed_at timestamptz
);
create unique index if not exists reservations_unique_bank_ref
  on public.reservations (lower(trim(payment_reference)))
  where status = 'confirmed' and payment_reference is not null;
create index if not exists reservations_raffle_status on public.reservations (raffle_id, status);
create index if not exists reservations_email_time on public.reservations (lower(buyer_email), created_at desc);
create table if not exists public.tickets (
  id bigint generated always as identity primary key,
  raffle_id uuid not null references public.raffles(id) on delete cascade,
  number integer not null check (number > 0),
  status text not null default 'available' check (status in ('available','reserved','sold')),
  reservation_id uuid references public.reservations(id) on delete restrict,
  unique (raffle_id, number),
  constraint ticket_reservation_match check (
    (status = 'available' and reservation_id is null)
    or (status in ('reserved','sold') and reservation_id is not null)
  )
);
create index if not exists tickets_raffle_status on public.tickets (raffle_id, status);
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id text references public.admin_users(user_id),
  action text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- PostgreSQL local: sin API pública a la base de datos.
-- La API de Next.js se conecta con DATABASE_URL exclusivamente desde el servidor.
-- El servicio de autenticación verifica identidad y autorización antes de ejecutar SQL.
revoke all on public.admin_users, public.club_settings, public.raffles,
  public.reservations, public.tickets, public.audit_log from public;

-- Alta de números y protección del tamaño de la emisión.
create function public.create_raffle_tickets() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.tickets (raffle_id, number)
  select new.id, generate_series(1, new.ticket_count);
  return new;
end; $$;
create trigger t_raffle_tickets after insert on public.raffles
  for each row execute function public.create_raffle_tickets();

create function public.raffle_before_update() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cbu text;
begin
  if new.ticket_count <> old.ticket_count then
    raise exception 'No se puede cambiar la cantidad de números de una rifa creada';
  end if;
  if new.price_cents <> old.price_cents and exists (
    select 1 from public.reservations where raffle_id = old.id
  ) then raise exception 'No se puede modificar el precio si ya hubo reservas'; end if;
  if new.status = 'published' then
    if nullif(trim(coalesce(new.permit_ref,'')), '') is null then
      raise exception 'Falta autorización / referencia legal para publicar';
    end if;
    select cbu into v_cbu from public.club_settings where id = 1;
    if v_cbu !~ '^\d{22}$' or v_cbu is null then
      raise exception 'Falta configurar el CBU del Club';
    end if;
  end if;
  new.updated_at := now();
  return new;
end; $$;
create trigger t_raffle_update before update on public.raffles
  for each row execute function public.raffle_before_update();

-- Una reserva es atómica: o se bloquean TODOS los números o ninguno.
-- No se vencen automáticamente: quedan 'reserved' hasta confirmar o rechazar.
create function public.reserve_tickets(
  p_raffle_id uuid, p_numbers integer[],
  p_buyer_name text, p_buyer_email text, p_buyer_phone text, p_token_hash text
) returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_raffle public.raffles%rowtype;
  v_ticket record;
  v_count integer := 0;
  v_reservation uuid;
  v_numbers integer[];
  v_bank jsonb;
begin
  select * into v_raffle from public.raffles where id = p_raffle_id and status = 'published' for share;
  if not found then raise exception 'Rifa no disponible'; end if;
  select to_jsonb(s) - 'id' - 'updated_at' into v_bank
    from public.club_settings s where s.id=1;
  if v_bank is null or coalesce(v_bank->>'cbu','') !~ '^\d{22}$' then
    raise exception 'El Club no tiene CBU válido para recibir transferencias';
  end if;
  if p_numbers is null or cardinality(p_numbers) < 1 or cardinality(p_numbers) > 20 then
    raise exception 'Seleccioná entre 1 y 20 números';
  end if;
  select array_agg(distinct n order by n) into v_numbers from unnest(p_numbers) n;
  if cardinality(v_numbers) <> cardinality(p_numbers) then raise exception 'Números repetidos'; end if;
  if exists (select 1 from unnest(v_numbers) n where n < 1 or n > v_raffle.ticket_count) then
    raise exception 'Número fuera del rango';
  end if;
  if (select count(*) from public.reservations where lower(buyer_email) = lower(p_buyer_email)
     and created_at > now() - interval '30 minutes') >= 4 then
    raise exception 'Demasiadas reservas recientes; intentá más tarde';
  end if;
  -- Orden determinista de locks para evitar reservas simultáneas cruzadas.
  for v_ticket in select id, number, status from public.tickets
     where raffle_id = p_raffle_id and number = any(v_numbers)
     order by number for update
  loop
    if v_ticket.status <> 'available' then raise exception 'Uno de los números ya no está disponible'; end if;
    v_count := v_count + 1;
  end loop;
  if v_count <> cardinality(v_numbers) then raise exception 'No se encontraron todos los números'; end if;

  insert into public.reservations (raffle_id, numbers, buyer_name, buyer_email, buyer_phone, amount_cents, token_hash, bank_snapshot)
  values (p_raffle_id, v_numbers, trim(p_buyer_name), lower(trim(p_buyer_email)), trim(p_buyer_phone),
          cardinality(v_numbers) * v_raffle.price_cents, p_token_hash, v_bank)
  returning id into v_reservation;
  update public.tickets set status = 'reserved', reservation_id = v_reservation
    where raffle_id = p_raffle_id and number = any(v_numbers);
  return v_reservation;
end; $$;

create function public.review_reservation(
  p_reservation_id uuid, p_action text, p_payment_reference text, p_actor text
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_res public.reservations%rowtype; v_affected integer;
begin
  if not exists (select 1 from public.admin_users where user_id = p_actor) then raise exception 'Administrador no autorizado'; end if;
  select * into v_res from public.reservations where id = p_reservation_id for update;
  if not found then raise exception 'Reserva inexistente'; end if;
  if v_res.status <> 'pending' then raise exception 'La reserva ya fue resuelta'; end if;
  if p_action = 'confirm' then
    if length(trim(coalesce(p_payment_reference,''))) < 4 then
      raise exception 'Ingresá una referencia bancaria verificada';
    end if;
    update public.tickets set status = 'sold'
      where raffle_id = v_res.raffle_id and reservation_id = v_res.id and status = 'reserved';
    get diagnostics v_affected = row_count;
    if v_affected <> cardinality(v_res.numbers) then raise exception 'La reserva no coincide con los tickets bloqueados'; end if;
    update public.reservations set status='confirmed', payment_reference=trim(p_payment_reference),
      confirmed_at=now(), reviewed_at=now(), reviewed_by=p_actor where id=v_res.id;
  elsif p_action = 'reject' then
    update public.tickets set status='available', reservation_id=null
      where raffle_id=v_res.raffle_id and reservation_id=v_res.id and status='reserved';
    get diagnostics v_affected = row_count;
    if v_affected <> cardinality(v_res.numbers) then raise exception 'La reserva no coincide con los tickets bloqueados'; end if;
    update public.reservations set status='rejected', reviewed_at=now(), reviewed_by=p_actor where id=v_res.id;
  else raise exception 'Acción inválida'; end if;
  insert into public.audit_log (actor_id, action, entity_id, metadata)
    values (p_actor, 'reservation_' || p_action, v_res.id, jsonb_build_object('raffle_id',v_res.raffle_id,'numbers',v_res.numbers));
end; $$;

-- Los permisos de EXECUTE por defecto se revocan a PUBLIC.
-- El propietario de la base (usado en la API protegida) conserva permisos.
revoke all on function public.reserve_tickets(uuid,integer[],text,text,text,text) from public;
revoke all on function public.review_reservation(uuid,text,text,text) from public;
revoke all on function public.create_raffle_tickets() from public;
revoke all on function public.raffle_before_update() from public;


-- Identidad interna; creada exclusivamente con scripts/create-admin.mjs en el VPS.
create table if not exists public.admin_accounts (
  user_id text primary key references public.admin_users(user_id) on delete cascade,
  email text not null unique,
  password_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint email_lowercase check (email = lower(trim(email)))
);
create table if not exists public.admin_sessions (
  id bigint generated always as identity primary key,
  user_id text not null references public.admin_accounts(user_id) on delete cascade,
  token_hash text not null unique check (length(token_hash)=64),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_admin_sessions_active on public.admin_sessions (token_hash,expires_at);
create table if not exists public.auth_login_attempts (
  email text primary key,
  failures integer not null default 0,
  locked_until timestamptz
);
revoke all on public.admin_accounts,public.admin_sessions,public.auth_login_attempts from public;
