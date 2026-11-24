export type RaffleStatus = "draft" | "published" | "closed";
export type TicketStatus = "available" | "reserved" | "sold";
export type ReservationStatus = "pending" | "confirmed" | "rejected";

export type Raffle = {
  id: string; slug: string; title: string; summary: string; description: string;
  prize: string; image_url: string | null; price_cents: number;
  ticket_count: number; draw_at: string | null; status: RaffleStatus;
  permit_ref: string | null; terms: string; created_at: string;
};
export type RaffleDraw = {
  raffle_id:string; provider:string; modality:string; rule_code:"lotba300_v1";
  official_draw_id:string; official_result_url:string; extract_numbers:string;
  picked_position:number|null; picked_lottery_number:string|null; winning_ticket:number|null;
  status:"configured"|"verified"; verified_by:string|null; verified_at:string|null;
};
export type PublicDraw = Omit<RaffleDraw, "verified_by"|"extract_numbers">;
export type Ticket = { number: number; status: TicketStatus };
export type Bank = {
  holder: string; bank_name: string; cbu: string; alias: string;
  whatsapp: string; instructions: string;
};
export type PublicRaffle = { raffle: Raffle; tickets: Ticket[]; bank: Bank | null; draw?: PublicDraw | null };
export type Reservation = {
  id: string; raffle_id: string; buyer_name: string; buyer_email: string;
  buyer_phone: string; numbers: number[]; amount_cents: number;
  status: ReservationStatus; receipt_path: string | null;
  payment_reference: string | null; created_at: string; confirmed_at: string | null;
};
