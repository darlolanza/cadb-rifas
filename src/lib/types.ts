export type RaffleStatus = "draft" | "published" | "closed";
export type TicketStatus = "available" | "reserved" | "sold";
export type ReservationStatus = "pending" | "confirmed" | "rejected";

export type Raffle = {
  id: string; slug: string; title: string; summary: string; description: string;
  prize: string; image_url: string | null; price_cents: number;
  ticket_count: number; draw_at: string | null; status: RaffleStatus;
  permit_ref: string | null; terms: string; created_at: string;
};
export type Ticket = { number: number; status: TicketStatus };
export type Bank = {
  holder: string; bank_name: string; cbu: string; alias: string;
  whatsapp: string; instructions: string;
};
export type PublicRaffle = { raffle: Raffle; tickets: Ticket[]; bank: Bank | null };
export type Reservation = {
  id: string; raffle_id: string; buyer_name: string; buyer_email: string;
  buyer_phone: string; numbers: number[]; amount_cents: number;
  status: ReservationStatus; receipt_path: string | null;
  payment_reference: string | null; created_at: string; confirmed_at: string | null;
};
