import type { Bank, PublicRaffle, Raffle, Reservation } from "./types";
const now = new Date().toISOString();
export const demoRaffles: Raffle[] = [
  { id: "demo-1", slug: "gran-rifa-del-club", title: "Gran rifa del básquet", summary: "Cada número es una ayuda para seguir haciendo crecer nuestro club.", description: "Lo recaudado nos ayuda a sostener actividades, materiales y nuevos proyectos deportivos. Esta campaña es ficticia y se incluye solamente para mostrar cómo se verá el sitio.", prize: "Premio principal a definir", image_url: null, price_cents: 500000, ticket_count: 100, draw_at: null, status: "published", permit_ref: "DEMO — SIN VALIDEZ", terms: "Demostración. No se reciben pagos ni reservas reales.", created_at: now },
  { id: "demo-2", slug: "colabora-con-el-basquet", title: "Colaborá con el minibásquet", summary: "Apoyá las actividades de las categorías formativas.", description: "Rifa ficticia para probar el diseño y las estadísticas.", prize: "Premios a definir", image_url: null, price_cents: 300000, ticket_count: 150, draw_at: null, status: "published", permit_ref: "DEMO — SIN VALIDEZ", terms: "Demostración.", created_at: now }
];
export const demoBank: Bank | null = null;
export const demoTickets = (raffle: Raffle) => Array.from({ length: raffle.ticket_count }, (_, index) => ({
  number: index + 1,
  status: index < (raffle.id === "demo-1" ? 42 : 63) ? "sold" as const : index < (raffle.id === "demo-1" ? 55 : 77) ? "reserved" as const : "available" as const
}));
export function demoPublic(slug: string): PublicRaffle | null {
  const raffle = demoRaffles.find(r => r.slug === slug);
  return raffle ? { raffle, tickets: demoTickets(raffle), bank: demoBank } : null;
}
export const demoReservations: Reservation[] = [
  { id: "demo-res-1", raffle_id: "demo-1", buyer_name: "Ana Rodríguez", buyer_email: "ana@ejemplo.com", buyer_phone: "2901000000", numbers: [56, 57], amount_cents: 1000000, status: "pending", receipt_path: "demo", payment_reference: null, created_at: now, confirmed_at: null },
  { id: "demo-res-2", raffle_id: "demo-1", buyer_name: "Marcos Pérez", buyer_email: "marcos@ejemplo.com", buyer_phone: "2901000000", numbers: [58], amount_cents: 500000, status: "pending", receipt_path: null, payment_reference: null, created_at: now, confirmed_at: null }
];

// Ventas ficticias para que los gráficos y filtros puedan probarse sin conexión.
for (let index = 0; index < 21; index++) {
  const r = demoRaffles[index % 2];
  const date = new Date(); date.setDate(date.getDate() - (index % 14));
  demoReservations.push({
    id: `demo-confirmed-${index}`, raffle_id: r.id,
    buyer_name: `Socio de ejemplo ${index + 1}`,
    buyer_email: `socio${index+1}@ejemplo.com`, buyer_phone: "2901000000",
    numbers: [index*2+1, index*2+2], amount_cents:r.price_cents*2,
    status:"confirmed", receipt_path:null, payment_reference:`DEMO-${index}`,
    created_at:date.toISOString(), confirmed_at:date.toISOString()
  });
}
