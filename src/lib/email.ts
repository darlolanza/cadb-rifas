import { adminDb } from "./supabase";
import { money, padded, siteUrl } from "./format";
const clean = (text:string) => text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
/** Opcional: requiere proveedor Resend y dominio del Club validado. El pago NO depende del email. */
export async function sendConfirmation(reservationId: string): Promise<{sent:boolean;reason?:string}> {
  const key=process.env.RESEND_API_KEY;const from=process.env.MAIL_FROM;
  if(!key || !from)return {sent:false,reason:"Correo no configurado"};
  const db=adminDb();
  const {data:r}=await db.from("reservations").select("id,raffle_id,buyer_name,buyer_email,numbers,amount_cents,status").eq("id",reservationId).maybeSingle();
  if(!r || r.status!=="confirmed")return {sent:false,reason:"Reserva sin confirmar"};
  const {data:raffle}=await db.from("raffles").select("title,slug,ticket_count").eq("id",r.raffle_id).maybeSingle();
  const title=raffle?.title || "Rifa del Club";
  const html=`<div style="font-family:Arial,sans-serif;max-width:590px;margin:auto;color:#222">
    <div style="background:#1b1b1b;color:#f2c64b;padding:25px;font-weight:bold">CLUB DE AMIGOS DEL BASKET</div>
    <div style="padding:25px"><h1 style="font-size:25px">¡Tu participación está confirmada!</h1>
      <p>Hola ${clean(r.buyer_name)}. Verificamos tu transferencia y estos números ya son tuyos:</p>
      <p style="font-size:22px;font-weight:bold">${r.numbers.map((n:number)=>clean(padded(n,raffle?.ticket_count||999))).join(" · ")}</p>
      <p><b>Rifa:</b> ${clean(title)}</p><p><b>Importe acreditado:</b> ${money(r.amount_cents)}</p>
      <p>Conservá este correo. Podés consultar la campaña en <a href="${siteUrl()}/r/${encodeURIComponent(raffle?.slug||"")}">la página del Club</a>.</p>
      <p style="color:#777;font-size:12px">La confirmación fue realizada por el administrador después de verificar el ingreso bancario.</p>
    </div></div>`;
  try{
    const response=await fetch("https://api.resend.com/emails",{
      method:"POST",headers:{"Authorization":`Bearer ${key}`,"Content-Type":"application/json"},
      body:JSON.stringify({from,to:[r.buyer_email],subject:`Números confirmados · ${title}`,html}),cache:"no-store"
    });
    return response.ok?{sent:true}:{sent:false,reason:`Servicio de correo respondió ${response.status}`};
  }catch{return {sent:false,reason:"No fue posible conectar con el servicio de email"};}
}
