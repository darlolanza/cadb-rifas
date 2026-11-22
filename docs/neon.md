# Migración CADB Rifas → Neon PostgreSQL

## Estado verificado (22/11/2026)

Proyecto Neon: `long-mode-51544907`, rama `production`, base `neondb`, PostgreSQL 18.

El esquema principal ya fue aplicado a Neon. Existen `admin_users`, `club_settings`, `raffles`, `reservations`, `tickets`, `audit_log`. Se comprobaron tablas vacías, con el registro inicial de `club_settings`.

Almacenamiento Neon Object Storage: dos buckets configurados: `comprobantes` **privado** y `portadas-rifas` **lectura pública**.

El archivo `neon/migrations/20261122_initial.sql` documenta el esquema para una **base nueva y vacía**. No volver a ejecutarlo sobre producción sin revisar estado y migraciones aplicadas.

## Faltan cambios antes de activar Neon en Cloudflare

**Las variables de Neon ya están integradas en el código de la rama de migración.** Se reemplazaron PostgREST, Auth y Storage por las conexiones de Neon; hay que verificar el build y configurar secretos de Cloudflare.

1. Sustituir `src/lib/supabase.ts` y las consultas `.from(...)` por un adaptador SQL PostgreSQL de servidor compatible con Cloudflare Workers.
2. Mantener `reserve_tickets` y `review_reservation` como operaciones atómicas de PostgreSQL. No calcular disponibilidad solamente en la interfaz.
3. Implementar Neon Auth (Better Auth), validar sesiones del lado servidor y restringir a administradores registrados; sin signup público al panel.
4. Sustituir `.storage` por subida y descarga firmada de Neon Object Storage, evitando exponer credenciales de archivos en el navegador.
5. Migrar el token de acceso privado a cada reserva, el captcha Turnstile y la auditoría.
6. Configurar `DATABASE_URL` solo como secreto de Cloudflare Workers, no como `NEXT_PUBLIC_*`. No subirla a GitHub.
7. Ejecutar pruebas concurrentes (dos usuarios reservando un mismo número), confirmación/rechazo con referencia bancaria y privacidad de comprobantes.

La rifa debe permanecer en **modo demostración**, sin aceptar reservas ni pagos reales, hasta verificar el flujo completo y la autorización legal ante IPRA.

## Diferencias clave del SQL

- Neon PostgreSQL no dispone de `auth.users`, `anon`, `authenticated`, `service_role` ni `storage.buckets` de Supabase.
- Los IDs de administradores pasan a `text` para usuarios de Neon Auth.
- Las funciones SQL se ejecutan solo desde el servidor, con identidad administrativa verificada cuando corresponda.
- Los buckets se administran por Neon Object Storage, **no** mediante SQL de Postgres.

`DATABASE_URL` representa una credencial privada de acceso a PostgreSQL: no insertarla en `.env.example` con valores reales ni en commits.

## Actualización de código
La rama `feature/neon-migration` contiene la adaptación de las rutas y el panel. Para uso real, cargar las variables de `.env.example` como secretos de Workers, autorizar al administrador en `public.admin_users` y comprobar la compilación y los tests en GitHub Actions.
