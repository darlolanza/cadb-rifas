"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock3, Copy, Info, MessageCircle, TriangleAlert, X, XCircle, ShieldCheck } from "lucide-react";
// Para restaurar el formulario de comprobantes: importar FileText y Upload de lucide-react.
import { money, padded } from "@/lib/format";
import { whatsappPaymentReceiptUrl } from "@/lib/whatsapp";
type State = { id:string;numbers:number[];amount_cents:number;status:"pending"|"confirmed"|"rejected";receipt_uploaded:boolean;confirmed_numbers?:number[];confirmed_amount_cents?:number;
raffle:{title:string;slug:string;mode?:"draw"|"sale";prize?:string;pickup_details?:string}; bank:{holder:string;bank_name:string;cbu:string;alias:string;instructions:string;whatsapp?:string}|null };
export function ReservationExperience({id,token}:{id:string;token:string}) {
  const [data,setData] = useState<State|null>(null); const [error,setError] = useState("");
  const [showWhatsappReminder,setShowWhatsappReminder]=useState(false);
  const reminderCloseRef=useRef<HTMLButtonElement>(null);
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
  return <main className="reservation-page container"><Link href="/" className="back-link"><ArrowLeft size={16}/> Volver al Club</Link>
    <div className="reservation-intro"><div className="eyebrow gold-text">{isSale?"PEDIDO DE PRODUCTOS":"RESERVA DE BONO"}</div><h1>{isSale?"Tu pedido.":"Tu reserva."}</h1><p>Conservá este enlace privado para consultar el estado de tus números {isSale?"de pedido":"reservados"} y enviar el comprobante por WhatsApp.</p></div>
    {error && <div className="alert error">{error}</div>}
    {!data && !error && <div className="loading-card">Cargando tu reserva…</div>}
    {data && <div className="reservation-columns"><section className="reservation-box">
      <div className={`state-icon ${data.status}`}>
        {data.status==="pending"?<Clock3 size={28}/>:data.status==="confirmed"?<CheckCircle2 size={28}/>:<XCircle size={28}/>}
      </div><span className="eyebrow">{data.raffle.title}</span>
      <h2>{data.status==="pending"?(data.confirmed_numbers?.length?"Números pendientes":"Números apartados"):data.status==="confirmed"?(isSale?"¡Compra confirmada!":"¡Pago confirmado!"):"Reserva rechazada"}</h2>
      <p>{data.status==="pending"?"Los números que figuran acá siguen reservados mientras verificamos el pago.":data.status==="confirmed"?isSale?"El Club verificó tu transferencia. Conservá tus números de pedido para retirar los productos.":"El administrador verificó el ingreso de tu transferencia. Tus números ya están vendidos a tu nombre.":"El administrador rechazó esta reserva y liberó los números."}</p>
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
      <p>Realizá la transferencia desde tu banco al CBU de la cuenta del Club. {isSale?"El retiro del producto se habilita cuando se acredita el pago.":"El pago se verifica manualmente."}</p>
      {data.bank?.cbu ? <div className="bank-fields">
        {([ ["BANCO", data.bank.bank_name], ["TITULAR",data.bank.holder], ["CBU",data.bank.cbu], ["ALIAS",data.bank.alias] ] as string[][]).map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong><button title={`Copiar ${label}`} onClick={()=>copy(value)}><Copy size={17}/></button></div>)}
        {data.bank.instructions&&<p className="bank-instructions"><Info size={15}/>{data.bank.instructions}</p>}
      </div>:<div className="alert error">El Club todavía no configuró la cuenta bancaria. Comunicate con el organizador antes de pagar.</div>}
      <div className="payment-whatsapp-reminder" role="note">
        <div className="payment-whatsapp-reminder-title"><Info size={19} aria-hidden="true"/> ¡IMPORTANTE! NO TE OLVIDES</div>
        <p>Enviá al <strong>WhatsApp del Club</strong> el <strong>comprobante de transferencia JUNTO CON LOS {isSale?"NÚMEROS DE PEDIDO":"NÚMEROS QUE ELEGISTE"}</strong>.</p>
        <div className="payment-whatsapp-numbers"><span>{isSale?"NÚMEROS DE PEDIDO":"TUS NÚMEROS"}</span><strong>{data.numbers.map(n=>padded(n,999)).join(" · ")}</strong></div>
        {whatsappReceiptLink ? <button type="button" className="payment-whatsapp-send" onClick={()=>setShowWhatsappReminder(true)}>
          <MessageCircle size={21} aria-hidden="true"/> Enviar números por WhatsApp
        </button> : <p className="payment-whatsapp-unavailable">El WhatsApp del Club no está configurado correctamente. Comunicate con el organizador.</p>}
        <small><strong>Antes de enviar:</strong> adjuntá en el chat la foto o PDF de tu comprobante. {isSale?"Los números de pedido":"Los números"} ya están escritos en el mensaje de WhatsApp. El botón abre el chat, no lo envía automáticamente.</small>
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
    {showWhatsappReminder&&whatsappReceiptLink&&
      <div className="wa-reminder-overlay" onMouseDown={event=>{if(event.target===event.currentTarget)setShowWhatsappReminder(false);}}>
        <div className="wa-reminder-dialog" role="dialog" aria-modal="true" aria-labelledby="wa-reminder-title" aria-describedby="wa-reminder-description">
          <button ref={reminderCloseRef} type="button" className="wa-reminder-close" aria-label="Cerrar aviso" onClick={()=>setShowWhatsappReminder(false)}><X size={19}/></button>
          <span className="wa-reminder-icon"><TriangleAlert size={27} aria-hidden="true"/></span>
          <h2 id="wa-reminder-title">Antes de enviar</h2>
          <p id="wa-reminder-description">No olvides adjuntar el <strong>comprobante de transferencia</strong> en WhatsApp.</p>
          <div className="wa-reminder-actions">
            <button type="button" className="wa-reminder-back" onClick={()=>setShowWhatsappReminder(false)}>Volver</button>
            <a href={whatsappReceiptLink} target="_blank" rel="noopener noreferrer" className="wa-reminder-submit" onClick={()=>setShowWhatsappReminder(false)}>
              Enviar <MessageCircle size={18} aria-hidden="true"/>
            </a>
          </div>
        </div>
      </div>}
  </main>;
}
