"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock3, Copy, Info, MessageCircle, TriangleAlert, X, XCircle, ShieldCheck, Trophy, ArrowUpRight } from "lucide-react";
// Para restaurar el formulario de comprobantes: importar FileText y Upload de lucide-react.
import { money, padded } from "@/lib/format";
import { whatsappPaymentReceiptUrl, whatsappPhone } from "@/lib/whatsapp";
type State = { id:string;numbers:number[];amount_cents:number;status:"pending"|"confirmed"|"rejected";receipt_uploaded:boolean;draw_completed?:boolean;winning_prizes?:Array<{ordinal:number;title:string;winner_number:number}>;winner_contact?:string|null;confirmed_numbers?:number[];confirmed_amount_cents?:number;
raffle:{title:string;slug:string;mode?:"draw"|"sale";prize?:string;pickup_details?:string;ticket_count?:number}; bank:{holder:string;bank_name:string;cbu:string;alias:string;instructions:string;whatsapp?:string}|null };
export function ReservationExperience({id,token}:{id:string;token:string}) {
  const [data,setData] = useState<State|null>(null); const [error,setError] = useState("");
  const [showWhatsappReminder,setShowWhatsappReminder]=useState(false);
  const reminderCloseRef=useRef<HTMLButtonElement>(null);
  const paymentNoticeRef=useRef<HTMLDialogElement>(null);
  const acknowledgedNotice=useRef<string|null>(null);
  const [acceptedNoticeId,setAcceptedNoticeId]=useState<string|null>(null);
  useEffect(()=>{
    const dialog=paymentNoticeRef.current;
    if(!dialog)return;
    if(data?.status==="pending"&&data.id===id&&acknowledgedNotice.current!==id){
      if(!dialog.open)dialog.showModal();
    }else if(dialog.open)dialog.close();
  },[data?.status,data?.id,id]);
  function acknowledgePaymentNotice(){
    if(acceptedNoticeId!==id)return;
    acknowledgedNotice.current=id;
    paymentNoticeRef.current?.close();
  }
  // Estado reservado para restaurar la carga de comprobantes:
  // const [busy,setBusy] = useState(false); const [uploaded,setUploaded] = useState(false);
  async function fetchState(){
    const res=await fetch("/api/reservas/estado",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,token})});
    const json=await res.json(); if(!res.ok) throw new Error(json.error || "No se encontró la reserva");
    setData(json);return json as State;
  }
  useEffect(()=>{fetchState().catch(e=>setError(e.message)); const timer=setInterval(()=>fetchState().catch(()=>{}),25000);return()=>clearInterval(timer);},[id,token]);
  useEffect(()=>{
    if(!showWhatsappReminder)return;
    reminderCloseRef.current?.focus();
    const onKeyDown=(event:KeyboardEvent)=>{
      if(event.key==="Escape")setShowWhatsappReminder(false);
    };
    window.addEventListener("keydown",onKeyDown);
    return ()=>window.removeEventListener("keydown",onKeyDown);
  },[showWhatsappReminder]);
  const copy=(value:string)=>navigator.clipboard.writeText(value);
  /* Handler original de carga de comprobantes, conservado para restauración.
  async function upload(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setError("");setBusy(true);
    const file=(e.currentTarget.elements.namedItem("receipt") as HTMLInputElement).files?.[0];
    if(!file){setBusy(false);return;}
    const form=new FormData();form.set("token",token);form.set("file",file);
    try{const response=await fetch(`/api/reservas/${id}/comprobante`,{method:"POST",body:form});const json=await response.json();if(!response.ok)throw new Error(json.error);
      setUploaded(true);await fetchState();}
    catch(e){setError(e instanceof Error?e.message:"Error al subir comprobante");}finally{setBusy(false);}
  }
  */
  const whatsappReceiptLink=data?.status==="pending" ? whatsappPaymentReceiptUrl({
    clubPhone:data.bank?.whatsapp || "",
    raffle:data.raffle.title,
    numbers:data.numbers,
    amount:money(data.amount_cents),
    reservationId:data.id,mode:data.raffle.mode,product:data.raffle.prize
  }):null;
  const isSale=data?.raffle.mode==="sale";
  const hasConfirmedSale=!!data&&(data.status==="confirmed"||!!data.confirmed_numbers?.length);
  const wins=data?.winning_prizes||[];
  const winnerPhone=whatsappPhone(data?.winner_contact||"");
  const winnerLink=data&&wins.length&&winnerPhone?`https://wa.me/${winnerPhone}?text=${encodeURIComponent(["Hola, Club de Amigos del Basket. ¡Gané en el sorteo!",`Bono: ${data.raffle.title}`,...wins.map(p=>`Premio ${p.ordinal}: ${p.title} · Número ${padded(p.winner_number,data.raffle.ticket_count||999)}`),`Reserva: ${data.id}`,"Quisiera coordinar el retiro. ¡Muchas gracias!"].join("\n"))}`:null;
  return <main className="reservation-page container"><Link href="/" className="back-link"><ArrowLeft size={16}/> Volver al Club</Link>
    <div className="reservation-intro"><div className="eyebrow gold-text">{isSale?"PEDIDO DE PRODUCTOS":"RESERVA DE BONO"}</div><h1>{isSale?"Tu pedido.":"Tu reserva."}</h1><p>Conservá este enlace privado para consultar el estado de tus números {isSale?"de pedido":"reservados"} y enviar el comprobante por WhatsApp.</p></div>
    {error && <div className="alert error">{error}</div>}
    {!data && !error && <div className="loading-card">Cargando tu reserva…</div>}
    {data&&wins.length>0&&<section className="winner-celebration" aria-label="Resultado de tu participación" aria-live="polite">
      <div className="winner-heading"><span className="winner-icon"><Trophy size={30} aria-hidden="true"/></span><div><div className="winner-kicker">RESULTADO CONFIRMADO</div><h2>¡Ganaste!</h2><p>{wins.length===1?"Tu número salió ganador.":"Tus números salieron ganadores."} ¡Felicitaciones!</p></div></div>
      <div className="winner-prizes">{wins.map(p=><div className="winner-prize" key={p.ordinal}><div><small>PREMIO {p.ordinal}</small><strong>{p.title}</strong></div><div className="winner-number"><small>NÚMERO GANADOR</small><strong>{padded(p.winner_number,data.raffle.ticket_count||999)}</strong></div></div>)}</div>
      <div className="winner-next"><h3>Coordiná el retiro de {wins.length===1?"tu premio":"tus premios"}</h3><p>Comunicate con el Club para acordar cuándo y dónde retirar. Conservá este enlace privado y presentalo al momento de la entrega.</p>{winnerLink?<a className="winner-cta" href={winnerLink} target="_blank" rel="noopener noreferrer"><MessageCircle size={20} aria-hidden="true"/> Coordinar retiro por WhatsApp <ArrowUpRight size={18} aria-hidden="true"/></a>:<p>Contactá al organizador por los canales oficiales del Club.</p>}<Link className="winner-results" href={`/r/${data.raffle.slug}`}>Ver resultados del sorteo <ArrowUpRight size={14}/></Link></div>
    </section>}
    {data&&data.draw_completed&&!isSale&&wins.length===0&&hasConfirmedSale&&<section className="winner-finished" role="status"><strong>El sorteo finalizó</strong><p>Esta vez tus números no resultaron ganadores. ¡Gracias por colaborar con el Club!</p><Link href={`/r/${data.raffle.slug}`}>Ver resultados del sorteo <ArrowUpRight size={14}/></Link></section>}
    {data && <div className="reservation-columns"><section className="reservation-box">
      <div className={`state-icon ${data.status}`}>
        {data.status==="pending"?<Clock3 size={28}/>:data.status==="confirmed"?<CheckCircle2 size={28}/>:<XCircle size={28}/>}
      </div><span className="eyebrow">{data.raffle.title}</span>
      <h2>{data.status==="pending"?(data.confirmed_numbers?.length?"Números pendientes":"Números apartados"):data.status==="confirmed"?(isSale?"¡Compra confirmada!":"¡Pago confirmado!"):"Reserva rechazada"}</h2>
      <p>{data.status==="pending"?"La confirmación del pago no es automática. El Club verifica las transferencias manualmente y puede demorar. Mientras tu reserva esté vigente, nadie más podrá comprar los números que elegiste.":data.status==="confirmed"?isSale?"El Club verificó tu transferencia. Conservá tus números de pedido para retirar los productos.":"El administrador verificó el ingreso de tu transferencia. Tus números ya están vendidos a tu nombre.":"El administrador rechazó esta reserva y liberó los números."}</p>
      <div className="reservation-numbers">{data.numbers.map(n=><span key={n}>{padded(n,999)}</span>)}</div>
      <div className="order-total light"><span>{data.confirmed_numbers?.length?"Importe de estos números":"Importe total"}</span><strong>{money(data.amount_cents)}</strong></div>
      {!!data.confirmed_numbers?.length&&<div className="partial-paid-buyer" role="status">
        <div className="partial-paid-buyer-heading"><CheckCircle2 size={19}/><strong>{data.confirmed_numbers.length} {data.confirmed_numbers.length===1?"número confirmado":"números confirmados"}</strong></div>
        <div className="partial-paid-buyer-numbers">{data.confirmed_numbers.map(n=><span key={n}>{padded(n,999)}</span>)}</div>
        <p>Pago acreditado: <strong>{money(Number(data.confirmed_amount_cents)||0)}</strong>. {data.status==="pending"?"Los números de arriba todavía están pendientes.":"Estos números permanecen confirmados."}</p>
      </div>}
      {isSale&&hasConfirmedSale&&<section className="pickup-confirmed-box" aria-label="Información para retirar tu compra">
        <div className="pickup-confirmed-head"><CheckCircle2 size={20}/><strong>Retirá tus productos</strong></div>
        <p><strong>Producto:</strong> {data.raffle.prize}</p>
        <p className="pickup-confirmed-details"><strong>Dónde y cuándo retirar:</strong><span>{data.raffle.pickup_details}</span></p>
        <small>Presentá tus números de pedido confirmados y tu nombre al retirar.</small>
      </section>}
      <div className="reservation-ref">ID de reserva: <code>{data.id}</code></div>
      <Link href={`/r/${data.raffle.slug}`} className="back-link">Ver el bono <ArrowLeft size={14}/></Link>
    </section>
    {data.status==="pending" && <section className="reservation-box bank-box"><div className="eyebrow gold-text">PASO SIGUIENTE</div><h2>Transferí al Club.</h2>
      <p>Realizá la transferencia desde tu banco al CBU de la cuenta del Club. {isSale?"El retiro del producto se habilita cuando el Club confirma el pago.":"El Club verifica el pago manualmente."}</p>
      {data.bank?.cbu ? <div className="bank-fields">
        {([ ["BANCO", data.bank.bank_name], ["TITULAR",data.bank.holder], ["CBU",data.bank.cbu], ["ALIAS",data.bank.alias] ] as string[][]).map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong><button title={`Copiar ${label}`} onClick={()=>copy(value)}><Copy size={17}/></button></div>)}
        {data.bank.instructions&&<p className="bank-instructions"><Info size={15}/>{data.bank.instructions}</p>}
      </div>:<div className="alert error">El Club todavía no configuró la cuenta bancaria. Comunicate con el organizador antes de pagar.</div>}
      <div className="payment-whatsapp-reminder" role="note">
        <div className="payment-whatsapp-reminder-title"><Info size={19} aria-hidden="true"/> ¡IMPORTANTE! NO TE OLVIDES</div>
        <p>Enviá el mensaje al <strong>WhatsApp del Club</strong> para informar tu reserva. No necesitás haber realizado la transferencia todavía.</p>
        <div className="payment-whatsapp-numbers"><span>{isSale?"NÚMEROS DE PEDIDO":"TUS NÚMEROS"}</span><strong>{data.numbers.map(n=>padded(n,999)).join(" · ")}</strong></div>
        {whatsappReceiptLink ? <button type="button" className="payment-whatsapp-send" onClick={()=>setShowWhatsappReminder(true)}>
          <MessageCircle size={21} aria-hidden="true"/> Enviar números por WhatsApp
        </button> : <p className="payment-whatsapp-unavailable">El WhatsApp del Club no está configurado correctamente. Comunicate con el organizador.</p>}
        <small><strong>Recordá:</strong> una vez realizada la transferencia, enviá el comprobante en la misma conversación de WhatsApp dentro de las 24 horas. Tus números ya están incluidos en el mensaje. El botón abre el chat; tenés que enviar el mensaje.</small>
      </div>
      {/* Bloque de carga de comprobantes oculto: se conserva comentado para recuperarlo en el futuro.
          El flujo visible actual solicita enviar comprobante y números al WhatsApp del Club.
                <hr/><div className="eyebrow">ADJUNTÁ EL COMPROBANTE</div>
                <p>Una vez que hayas transferido, subí una imagen o PDF. El comprobante no confirma el pago por sí solo.</p>
                {data.receipt_uploaded&&<div className="alert success"><FileText size={18}/> Comprobante recibido. Pendiente de revisión bancaria.</div>}
                <form className="upload-row" onSubmit={upload}><label className="file-input">Elegir comprobante<input name="receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required/></label><button className="primary-button" disabled={busy}>{busy?"Subiendo...":"Enviar"}<Upload size={16}/></button></form>
                <small className="hint">JPG, PNG, WebP o PDF · máximo 5 MB.</small>
          
      */}
      <div className="bank-footer"><ShieldCheck size={18}/> Nunca confirmamos una venta únicamente por una captura de pantalla.</div>
    </section>}
    </div>}
    <dialog ref={paymentNoticeRef} className="reservation-payment-notice" aria-labelledby="payment-notice-title" aria-describedby="payment-notice-description payment-notice-required" onCancel={event=>event.preventDefault()} onKeyDownCapture={event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();}}} onClose={()=>{const dialog=paymentNoticeRef.current;if(dialog?.isConnected&&data?.status==="pending"&&data.id===id&&acknowledgedNotice.current!==id&&!dialog.open)dialog.showModal();}}>
      <div className="payment-notice-content">
        <span className="payment-notice-icon"><Info size={26} aria-hidden="true"/></span>
        <div className="eyebrow gold-text">PASO IMPORTANTE</div>
        <h2 id="payment-notice-title" tabIndex={-1} autoFocus>{isSale?"Completá tu pedido":"Completá tu reserva"}</h2>
        <p id="payment-notice-description">Tus números ya están reservados. Para completar {isSale?"tu compra":"tu reserva"}, seguí estos pasos:</p>
        <p><strong>La confirmación del pago no es automática.</strong> El Club verifica las transferencias manualmente y puede demorar. Mientras tu reserva esté vigente, nadie más podrá comprar los números que elegiste.</p>
        <div className="payment-notice-required" id="payment-notice-required"><strong>1. Informá tu reserva por WhatsApp.</strong><span>Los números ya están incluidos en el mensaje.</span><strong>2. Realizá la transferencia.</strong><span>Podés hacerla ahora o más tarde.</span><strong>3. Enviá el comprobante.</strong><span>Después de transferir, envialo en la misma conversación de WhatsApp.</span></div>
        <p>Usá el botón <strong>«Enviar números por WhatsApp»</strong> debajo de los datos bancarios. Podés enviar el mensaje ahora, aunque todavía no hayas transferido.</p>
        <div className="payment-notice-note"><Clock3 size={18} aria-hidden="true"/><span>Tenés 24 horas para realizar la transferencia y enviar el comprobante para conservar tu reserva. El Club confirmará el pago una vez verificado.</span></div>
        <label className="payment-notice-accept"><input type="checkbox" role="switch" checked={acceptedNoticeId===id} onChange={event=>setAcceptedNoticeId(event.target.checked?id:null)}/><span className="payment-notice-switch" aria-hidden="true"/><span>Entiendo y acepto las condiciones.</span></label>
        <button type="button" className="primary-button wide payment-notice-continue" disabled={acceptedNoticeId!==id} onClick={acknowledgePaymentNotice}>Continuar <ArrowUpRight size={17} aria-hidden="true"/></button>
      </div>
    </dialog>
    {showWhatsappReminder&&whatsappReceiptLink&&
      <div className="wa-reminder-overlay" onMouseDown={event=>{if(event.target===event.currentTarget)setShowWhatsappReminder(false);}}>
        <div className="wa-reminder-dialog" role="dialog" aria-modal="true" aria-labelledby="wa-reminder-title" aria-describedby="wa-reminder-description">
          <button ref={reminderCloseRef} type="button" className="wa-reminder-close" aria-label="Cerrar aviso" onClick={()=>setShowWhatsappReminder(false)}><X size={19}/></button>
          <span className="wa-reminder-icon"><TriangleAlert size={27} aria-hidden="true"/></span>
          <h2 id="wa-reminder-title">Recordá enviar el comprobante</h2>
          <p id="wa-reminder-description">Podés enviar el mensaje de reserva ahora y, una vez realizada la transferencia, enviar el <strong>comprobante</strong> en la misma conversación de WhatsApp. Tenés 24 horas para completar el pago y enviar el comprobante.</p>
          <div className="wa-reminder-actions">
            <button type="button" className="wa-reminder-back" onClick={()=>setShowWhatsappReminder(false)}>Volver</button>
            <a href={whatsappReceiptLink} target="_blank" rel="noopener noreferrer" className="wa-reminder-submit" onClick={()=>setShowWhatsappReminder(false)}>
              Enviar <MessageCircle size={18} aria-hidden="true"/>
            </a>
          </div>
        </div>
      </div>}
    <style>{`
      .reservation-payment-notice{position:fixed;inset:0;margin:auto;width:min(460px,calc(100% - 32px));max-height:calc(100dvh - 32px);padding:0;border:1px solid #e4b83d;border-radius:12px;background:#fff;color:#202020;overflow:auto;box-shadow:0 16px 64px #0004}.reservation-payment-notice::backdrop{background:rgba(20,20,20,.65)}.payment-notice-content{padding:clamp(20px,5vw,32px)}.payment-notice-icon{display:grid;place-items:center;width:52px;height:52px;background:#fff0be;color:#725407;border-radius:50%;margin-bottom:18px}#payment-notice-title:focus{outline:none}.payment-notice-content h2{font-size:clamp(25px,5vw,32px);line-height:1.15;margin:8px 0 14px;letter-spacing:-.03em}.payment-notice-content p{font-size:15px;line-height:1.6;color:#414141;margin:0 0 14px}.payment-notice-required{display:grid;gap:4px;padding:14px 16px;margin:0 0 16px;background:#fff0be;border:1px solid #e4b83d;border-radius:8px;color:#202020;font-size:clamp(16px,4vw,19px);line-height:1.35}.payment-notice-required strong{font-weight:750}.payment-notice-plus{font-size:18px;font-weight:700;color:#725407;line-height:1}.payment-notice-note{display:flex;align-items:flex-start;gap:9px;background:#f5f5f5;padding:12px;border-radius:6px;margin:18px 0;font-size:13px;line-height:1.5;color:#57451c}.payment-notice-note svg{flex-shrink:0}.payment-notice-content button:focus-visible{outline:3px solid #202020;outline-offset:3px}
      .payment-notice-accept{position:relative;display:flex;align-items:center;gap:12px;min-height:48px;margin:18px 0 14px;padding:10px 0;font-size:14px;font-weight:700;line-height:1.4;cursor:pointer}.payment-notice-accept input{position:absolute;opacity:0;width:48px;height:28px;left:0;margin:0}.payment-notice-switch{position:relative;display:block;flex:0 0 48px;height:28px;border-radius:20px;background:#737373;transition:background .15s}.payment-notice-switch:after{content:"";position:absolute;top:4px;left:4px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .15s}.payment-notice-accept input:checked+.payment-notice-switch{background:#202020}.payment-notice-accept input:checked+.payment-notice-switch:after{transform:translateX(20px)}.payment-notice-accept input:focus-visible+.payment-notice-switch{outline:3px solid #202020;outline-offset:4px}.payment-notice-continue:disabled{background:#e5e5e5!important;border-color:#e5e5e5!important;color:#666!important;cursor:not-allowed;opacity:1}@media(prefers-reduced-motion:reduce){.payment-notice-switch,.payment-notice-switch:after{transition:none}}
      .winner-celebration{margin:0 0 24px;padding:clamp(20px,4vw,36px);background:#fff8e3;border:1px solid #e4b83d;border-radius:12px;color:#202020;max-width:100%;overflow-wrap:anywhere}
      .winner-heading{display:flex;align-items:flex-start;gap:16px;margin-bottom:24px}.winner-icon{display:grid;place-items:center;width:58px;height:58px;flex-shrink:0;background:#e8b52c;color:#202020;border-radius:50%}.winner-kicker{font-size:11px;font-weight:800;letter-spacing:.12em;color:#715407}.winner-heading h2{font-size:clamp(36px,6vw,58px);line-height:1.05;margin:6px 0 9px;font-weight:850;letter-spacing:-.04em}.winner-heading p,.winner-next p,.winner-finished p{font-size:14px;line-height:1.6;margin:0;color:#514b3b}.winner-prizes{display:grid;gap:10px}.winner-prize{background:#fff;border:1px solid #e7d9ae;border-radius:7px;padding:16px;display:flex;justify-content:space-between;align-items:center;gap:16px}.winner-prize>div{display:flex;flex-direction:column;gap:6px;min-width:0}.winner-prize small{font-size:10px;font-weight:750;letter-spacing:.05em;color:#62583e}.winner-prize strong{font-size:19px}.winner-number{text-align:right;flex-shrink:0}.winner-number strong{font:800 30px/1.1 monospace;color:#202020}.winner-next{margin-top:24px}.winner-next h3{font-size:19px;margin:0 0 8px}.winner-cta{margin-top:17px;display:flex;align-items:center;justify-content:center;gap:10px;background:#176b41;color:#fff;border-radius:6px;min-height:48px;padding:12px 16px;font-size:14px;font-weight:750;text-align:center}.winner-cta svg{flex-shrink:0}.winner-cta:hover{background:#115331}.winner-results,.winner-finished a{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:750;text-decoration:underline;margin-top:15px}.winner-finished{padding:20px;border:1px solid #ddd;border-radius:8px;margin-bottom:20px;background:#fff}.winner-finished strong{display:block;margin-bottom:5px}.winner-cta:focus-visible,.winner-results:focus-visible,.winner-finished a:focus-visible{outline:3px solid #202020;outline-offset:3px}@media(max-width:420px){.winner-prize{gap:10px;padding:12px}.winner-prize strong{font-size:16px}.winner-number strong{font-size:25px}.winner-heading{gap:12px}.winner-icon{width:44px;height:44px}}
    `}</style>
  </main>;
}
