import { guard, fail } from "@/lib/http";
import { getAdminData } from "@/lib/data";
import { demoMode } from "@/lib/format";
const cell = (value: unknown) => {
  const s = String(value ?? "").replace(/"/g,'""');
  // Evita CSV formula injection al abrirlo en Excel/Sheets.
  const safe = /^[\s]*[=+@-]/.test(s) ? "'" + s : s;
  return `"${safe}"`;
};
export async function GET(request: Request) {
  if (demoMode() || !(await guard())) return fail("No autorizado",401);
  const data = await getAdminData();
  const id = new URL(request.url).searchParams.get("rifa");
  const all = id ? data.reservations.filter(r=>r.raffle_id===id) : data.reservations.filter(r=>!data.raffles.find(a=>a.id===r.raffle_id)?.is_test);
  const header = ["Reserva", "Rifa", "Comprador", "Email", "Teléfono", "Números", "Monto ARS", "Estado", "Referencia bancaria", "Creación", "Confirmación"];
  const rows = all.map(r => [r.id, data.raffles.find(a=>a.id===r.raffle_id)?.title || "", r.buyer_name, r.buyer_email, r.buyer_phone, r.numbers.join(" | "), (r.amount_cents/100).toFixed(2), r.status, r.payment_reference || "", r.created_at, r.confirmed_at || ""]);
  const csv = "\ufeff" + [header,...rows].map(row => row.map(cell).join(";")).join("\r\n");
  return new Response(csv, {headers: {"Content-Type":"text/csv; charset=utf-8", "Content-Disposition":"attachment; filename=ventas-club-basket.csv", "Cache-Control":"no-store"}});
}
