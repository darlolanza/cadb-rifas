import { adminDb } from "./neon-db";
import { money, padded, siteUrl } from "./format";
import nodemailer from "nodemailer";
const clean = (text:string) => text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
/** Confirmación por SMTP Gmail. El pago confirmado NO depende de la entrega del email. */
export async function sendConfirmation(reservationId: string): Promise<{sent:boolean;reason?:string}> {
  const password=process.env.GMAIL_APP_PASSWORD?.replace(/\\s+/g, "");
  const user=process.env.GMAIL_USER || "clubamigosdelbasketush@gmail.com";
  if(!password)return {sent:false,reason:"Contraseña de aplicación Gmail no configurada"};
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
  try {
    const transport=nodemailer.createTransport({
      host:"smtp.gmail.com",
      port:465,
      secure:true,
      auth:{user,pass:password},
      connectionTimeout:10000,
      greetingTimeout:10000,
      socketTimeout:15000
    });
    await transport.sendMail({
      from:{name:"Club de Amigos del Basket",address:user},
      to:r.buyer_email,
      subject:`Números confirmados · ${title}`,
      html
    });
    return {sent:true};
  } catch(error) {
    console.error("No se pudo enviar la confirmación de Gmail",error instanceof Error ? error.message : "Error SMTP");
    return {sent:false,reason:"No se pudo enviar el correo mediante Gmail. Podés reintentarlo desde el panel."};
  }
}
