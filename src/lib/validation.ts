import { z } from "zod";
export const reserveSchema = z.object({
  raffle_id: z.string().uuid(),
  numbers: z.array(z.number().int().positive()).min(1).max(20).refine(v => new Set(v).size === v.length, "No se pueden repetir números"),
  buyer_name: z.string().trim().min(3).max(120),
  buyer_email: z.string().trim().email().max(200),
  buyer_phone: z.string().trim().min(7).max(35),
  captcha: z.string().optional(),
  company: z.string().max(0).optional()
});
export const raffleSchema = z.object({
  title: z.string().trim().min(5).max(130),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(3).max(90),
  summary: z.string().trim().min(10).max(250),
  description: z.string().trim().min(15).max(6000),
  prize: z.string().trim().min(3).max(300),
  is_test: z.boolean().default(false),
  mode: z.enum(["draw","sale"]).default("draw"),
  pickup_details: z.string().trim().max(3000).default(""),
  price_pesos: z.coerce.number().int().min(1).max(100000000),
  ticket_count: z.coerce.number().int().min(1).max(5000),
  draw_at: z.string().nullable().optional(),
  image_url: z.union([z.string().url().max(1200),z.literal("")]).optional(),
  permit_ref: z.string().trim().max(160).optional(),
  digital_draw_approval_ref: z.string().trim().max(160).optional(),
  terms: z.string().trim().max(6000).optional()
}).superRefine((value,ctx)=>{
  if(value.mode==="draw"&&value.ticket_count<10)ctx.addIssue({code:"custom",path:["ticket_count"],message:"El sorteo requiere al menos diez números"});
  if(value.mode==="sale"&&value.pickup_details.length<10)ctx.addIssue({code:"custom",path:["pickup_details"],message:"Indicá dónde y cuándo se retiran los productos"});
});
export const bankSchema = z.object({
  holder: z.string().trim().min(3).max(120),
  bank_name: z.string().trim().min(3).max(100),
  cbu: z.string().trim().regex(/^\d{22}$/, "El CBU debe tener 22 dígitos"),
  alias: z.string().trim().min(6).max(30),
  whatsapp: z.string().trim().max(35),
  instructions: z.string().trim().max(1200)
});

export const prizeDraftSchema=z.object({
  title:z.string().trim().min(2).max(160),
  description:z.string().trim().max(1200),
  image_url:z.string().url().max(1200).nullable().optional()
});
export const prizeListSchema=z.array(prizeDraftSchema).min(1).max(50);
export function isOwnedPrizeImage(value:string|null|undefined,endpoint:string|undefined){
  if(!value)return true;
  try{
    if(!endpoint)return false;
    const url=new URL(value), base=new URL(endpoint);
    return url.protocol==="https:"&&url.origin===base.origin&&!url.username&&!url.password&&!url.search&&!url.hash&&/^\/portadas-rifas\/prize-[0-9a-f-]{36}\.webp$/.test(url.pathname);
  }catch{return false;}
}
