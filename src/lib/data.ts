import { adminDb } from "./neon-db";
import { demoMode } from "./format";
import { demoPublic, demoRaffles, demoTickets, demoReservations } from "./demo";
import type { Bank, PublicRaffle, PublicDraw, PublicPrize, Raffle, Reservation, Ticket } from "./types";

/** PostgREST returns at most ~1000 rows by default; always paginate ticket sets. */
async function fetchAll(table: string, columns: string, modifier?: (query: any) => any): Promise<any[]> {
  const result: any[] = [];
  for (let page = 0; page < 100; page++) {
    let query: any = adminDb().from(table).select(columns).range(page * 500, page * 500 + 499);
    if (modifier) query = modifier(query);
    const { data, error } = await query;
    if (error) throw error;
    result.push(...(data || []));
    if ((data || []).length < 500) return result;
  }
  throw new Error("Demasiados registros: ampliar la paginación del panel");
}
export async function getPublished() : Promise<Raffle[]> {
  if (demoMode()) return demoRaffles;
  const { data, error } = await adminDb().from("raffles").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data as Raffle[]).filter(r => r.status!=="draft"&&(!r.is_test||r.status==="published"));
}
export async function getRaffle(slug: string): Promise<PublicRaffle | null> {
  if (demoMode()) return demoPublic(slug);
  const db = adminDb();
  const { data: raffle } = await db.from("raffles").select("*").eq("slug", slug).maybeSingle();
  if (!raffle || raffle.status==="draft") return null;
  const [ticketData, { data: settings }, { data: draw }, { data: prizeRows, error: prizeError }] = await Promise.all([
    raffle.archived_at ? Promise.resolve([]) : fetchAll("tickets", "number,status", q => q.eq("raffle_id", raffle.id).order("number", { ascending: true })),
    raffle.archived_at ? Promise.resolve({data:null}) : db.from("club_settings").select("holder,bank_name,cbu,alias,whatsapp,instructions").eq("id", 1).maybeSingle(),
    db.from("raffle_live_draws").select("status,winner_number,eligible_numbers,entropy_hex,algorithm,started_at,confirmed_at").eq("raffle_id",raffle.id).eq("status","confirmed").maybeSingle(),
    db.from("raffle_prizes").select("ordinal,title,description,image_url,status,winner_number,confirmed_at").eq("raffle_id",raffle.id).order("ordinal",{ascending:true})
  ]);
  if(prizeError)throw prizeError;
  const prizes:PublicPrize[]=(prizeRows||[]).map((prize:any)=>({
    ordinal:prize.ordinal,title:prize.title,description:prize.description,image_url:prize.image_url??null,
    status:prize.status==="confirmed"?"confirmed":"pending",
    winner_number:prize.status==="confirmed"?prize.winner_number:null,
    confirmed_at:prize.status==="confirmed"?prize.confirmed_at:null
  }));
  return { raffle: raffle as Raffle, tickets: ticketData as Ticket[], bank: settings as Bank | null, draw: draw as PublicDraw | null, prizes };
}
export async function getAdminData() {
  if (demoMode()) return { raffles: demoRaffles, reservations: demoReservations, tickets: demoRaffles.flatMap(r => demoTickets(r).map(t => ({ ...t, raffle_id: r.id }))), settings: null as Bank | null,draws:[] as Array<{raffle_id:string;status:"started"|"confirmed"}> };
  const db = adminDb();
  const [raffles, reservations, tickets, { data: settings },draws] = await Promise.all([
    fetchAll("raffles", "*", q => q.order("created_at", { ascending: false })),
    fetchAll("reservations", "id,raffle_id,buyer_name,buyer_email,buyer_phone,numbers,amount_cents,status,receipt_path,payment_reference,parent_reservation_id,created_at,confirmed_at", q => q.order("created_at", { ascending: false })),
    fetchAll("tickets", "raffle_id,number,status", q => q.order("id", { ascending: true })),
    db.from("club_settings").select("holder,bank_name,cbu,alias,whatsapp,instructions").eq("id",1).maybeSingle(),
    fetchAll("raffle_live_draws","raffle_id,status")
  ]);
  return { raffles: raffles as Raffle[], reservations: reservations as Reservation[], tickets: tickets as (Ticket & { raffle_id: string })[], settings: settings as Bank | null,draws:draws as Array<{raffle_id:string;status:"started"|"confirmed"}> };
}
export function aggregate(raffles: Raffle[], reservations: Reservation[], tickets: Array<Ticket & { raffle_id: string }>) {
  const realIds=new Set(raffles.filter(r=>!r.is_test).map(r=>r.id));
  raffles=raffles.filter(r=>realIds.has(r.id));
  reservations=reservations.filter(r=>realIds.has(r.raffle_id));
  tickets=tickets.filter(t=>realIds.has(t.raffle_id));
  const confirmed = reservations.filter(r => r.status === "confirmed");
  const pending = reservations.filter(r => r.status === "pending");
  const revenue = confirmed.reduce((s, r) => s + Number(r.amount_cents), 0);
  const sold = tickets.filter(t => t.status === "sold").length;
  const reserved = tickets.filter(t => t.status === "reserved").length;
  const total = tickets.length;
  const uniqueBuyers = new Set(confirmed.map(r => r.buyer_email.toLowerCase())).size;
  const average = confirmed.length ? Math.round(revenue / confirmed.length) : 0;
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(); d.setUTCHours(12,0,0,0); d.setUTCDate(d.getUTCDate()-13+i);
    const key = d.toISOString().slice(0,10);
    return { key, label: `${d.getUTCDate()}/${d.getUTCMonth()+1}`, value: confirmed.filter(r => r.confirmed_at?.startsWith(key)).reduce((s, r) => s + Number(r.amount_cents), 0) };
  });
  return { revenue, sold, reserved, total, pending: pending.length, uniqueBuyers, average, active: raffles.filter(r => r.status === "published").length, days };
}
