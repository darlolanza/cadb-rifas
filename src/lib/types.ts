export type RaffleStatus = "draft" | "published" | "closed";
export type TicketStatus = "available" | "reserved" | "sold";
export type ReservationStatus = "pending" | "confirmed" | "rejected";

export type Raffle = {
  id: string; slug: string; title: string; summary: string; description: string;
  prize: string; image_url: string | null; price_cents: number;
  ticket_count: number; draw_at: string | null; status: RaffleStatus;
  mode?: "draw" | "sale"; pickup_details?:string;
  permit_ref: string | null; digital_draw_approval_ref?: string | null; prizes_locked?:boolean; archived_at?:string|null; is_test?:boolean; terms: string; created_at: string;
};
export type RaffleDraw = {
  raffle_id:string; provider:string; modality:string; rule_code:"lotba300_v1";
  official_draw_id:string; official_result_url:string; extract_numbers:string;
  picked_position:number|null; picked_lottery_number:string|null; winning_ticket:number|null;
  status:"configured"|"verified"; verified_by:string|null; verified_at:string|null;
};
export type LiveDraw = {
  raffle_id:string; status:"started"|"confirmed"; eligible_numbers:number[];
  winner_number:number|null; entropy_hex?:string; algorithm:string;
  started_at:string; confirmed_at:string|null;
};
export type PublicDraw = {
  status:"confirmed";winner_number:number;eligible_numbers:number[];entropy_hex:string;
  algorithm:string;started_at:string;confirmed_at:string;
};
export type RafflePrize = {
  id:string;raffle_id:string;ordinal:number;title:string;description:string;image_url?:string|null;
  status:"pending"|"revealed"|"confirmed";winner_number:number|null;
  revealed_at:string|null;confirmed_at:string|null;
};
export type PublicPrize = {
  ordinal:number;title:string;description:string;image_url?:string|null;
  status:"pending"|"confirmed";winner_number:number|null;confirmed_at:string|null;
};
export type DrawStagePrize = {
  ordinal:number;title:string;description:string;image_url?:string|null;
  status:"pending"|"revealed"|"confirmed";winner_number:number|null;confirmed_at:string|null;
};
export type DrawStageSession = {
  status:"started"|"confirmed";eligible_numbers:number[];started_at:string;confirmed_at:string|null;
};
export type Ticket = { number: number; status: TicketStatus };
export type Bank = {
  holder: string; bank_name: string; cbu: string; alias: string;
  whatsapp: string; instructions: string;
};
export type PublicRaffle = { raffle: Raffle; tickets: Ticket[]; bank: Bank | null; draw?: PublicDraw | null; prizes?: PublicPrize[] };
export type Reservation = {
  id: string; raffle_id: string; buyer_name: string; buyer_email: string;
  buyer_phone: string; numbers: number[]; amount_cents: number;
  status: ReservationStatus; receipt_path: string | null;
  parent_reservation_id?: string | null;
  payment_reference: string | null; created_at: string; confirmed_at: string | null;
};
