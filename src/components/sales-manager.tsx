"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Clock3, Download, Eye, FileText, MessageCircle, Search, X, XCircle } from "lucide-react";
import type { Raffle, Reservation } from "@/lib/types";
import { money, padded } from "@/lib/format";
import { whatsappConfirmationUrl } from "@/lib/whatsapp";
export function SalesManager({reservations,raffles,isDemo}:{reservations:Reservation[];raffles:Raffle[];isDemo:boolean}) {
  const router=useRouter();
  const [query,setQuery]=useState("");
  useEffect(()=>{const requested=new URLSearchParams(window.location.search).get("estado");if(requested && ["pending","confirmed","rejected"].includes(requested))setStatus(requested);},[]);
  const [status,setStatus]=useState("all");
  const [raffleId,setRaffleId]=useState("all");
  const [view,setView]=useState<Reservation|null>(null);
  const [bankRef,setBankRef]=useState("");
  const [checked,setChecked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notification,setNotification]=useState<{sent:boolean;message:string}|null>(null);
  const [resendBusy,setResendBusy]=useState(false);
  const matches=useMemo(()=>reservations.filter(r => (status==="all" || r.status===status) && (raffleId==="all" || r.raffle_id===raffleId) && (r.buyer_name.toLowerCase().includes(query.toLowerCase()) || r.buyer_email.toLowerCase().includes(query.toLowerCase()) || r.numbers.join(" ").includes(query))),[query,status,raffleId,reservations]);
  const statusLabel=(s:string)=>s==="pending"?"Pendiente":s==="confirmed"?"Confirmado":"Rechazado";
  const choose=(r:Reservation)=>{setView(r);setBankRef("");setChecked(false);setError("");};
  async function review(action:"confirm"|"reject"){
    if(!view)return;
    if(action==="reject" && !window.confirm("¿Rechazar esta reserva y liberar sus números?"))return;
    setBusy(true);setError("");
    try{
      const response=await fetch(`/api/admin/reservas/${view.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,payment_reference:bankRef,verified:checked})});
      const result=await response.json();if(!response.ok)throw new Error(result.error || "Error de revisión");
      if(action==="confirm"){
        const sent=result.email_sent===true;
        setNotification({sent,message:sent
          ?"Pago confirmado. Correo de confirmación enviado al comprador."
          :"Pago confirmado y números vendidos. El correo no se envió: "+(result.email_note||"servicio de correo no disponible")+". Podés reintentar desde la reserva confirmada."
        });
        // Mantener abierto el detalle para ofrecer WhatsApp inmediatamente después de confirmar.
        setView(prev=>prev?{...prev,status:"confirmed",payment_reference:bankRef}:prev);
      }else{
        setNotification({sent:true,message:"Reserva rechazada y números liberados."});
        setView(null);
      }
      router.refresh();
    }catch(e){setError(e instanceof Error?e.message:"Error");}finally{setBusy(false);}
  }
  async function resendConfirmation(){
    if(!view||view.status!=="confirmed"||resendBusy)return;
    setResendBusy(true);setError("");
    try{
      const response=await fetch(`/api/admin/reservas/${view.id}/reenviar`,{method:"POST"});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"No se pudo enviar el correo");
      setNotification({sent:true,message:"Correo de confirmación reenviado al comprador."});
      setView(null);
    }catch(e){
      const reason=e instanceof Error?e.message:"No se pudo reenviar el correo";
      setNotification({sent:false,message:"No se pudo enviar el correo: "+reason});
      setError(reason);
    }finally{setResendBusy(false);}
  }
  const whatsappLink=view?.status==="confirmed" ? whatsappConfirmationUrl({
    phone:view.buyer_phone,
    buyer:view.buyer_name,
    raffle:raffles.find(r=>r.id===view.raffle_id)?.title || "Rifa del Club",
    numbers:view.numbers,
    ticketCount:raffles.find(r=>r.id===view.raffle_id)?.ticket_count || 999,
    amount:money(view.amount_cents)
  }) : null;
  async function viewReceipt(id:string){
    const response=await fetch(`/api/admin/comprobantes/${id}`);const data=await response.json();
    if(response.ok)window.open(data.url,"_blank","noopener,noreferrer");else setError(data.error||"No se pudo abrir");
  }
  return <>
    {notification&&<div role="status" className={`email-delivery-alert ${notification.sent?"success":"warning"}`}>
      <div><strong>{notification.sent?"Notificación de pago":"Pago confirmado · Correo pendiente"}</strong><p>{notification.message}</p></div>
      <button type="button" aria-label="Cerrar notificación" onClick={()=>setNotification(null)}><X size={17}/></button>
    </div>}
    <div className="table-toolbar"><div className="searchbox"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar comprador, mail o número..." aria-label="Buscar reservas"/></div>
      <select aria-label="Filtrar por rifa" value={raffleId} onChange={e=>setRaffleId(e.target.value)}><option value="all">Todas las rifas</option>{raffles.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select>
      <select aria-label="Filtrar por estado" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Todos los estados</option><option value="pending">Pendientes</option><option value="confirmed">Confirmados</option><option value="rejected">Rechazados</option></select>
      <a className={`outline-button ${isDemo?"disabled-link":""}`} href={isDemo?"#":`/api/admin/exportar${raffleId!=="all"?`?rifa=${encodeURIComponent(raffleId)}`:""}`} onClick={e=>isDemo&&e.preventDefault()}><Download size={16}/> Exportar CSV</a>
    </div>
    <div className="panel table-panel"><div className="table-scroll"><table className="sales-table"><thead><tr><th>COMPRADOR</th><th>RIFA / NÚMEROS</th><th>IMPORTE</th><th>COMPROBANTE</th><th>ESTADO</th><th></th></tr></thead><tbody>
      {matches.map(r=><tr key={r.id}><td><strong>{r.buyer_name}</strong><small>{r.buyer_email}</small></td><td><strong>{raffles.find(x=>x.id===r.raffle_id)?.title || "Rifa"}</strong><small className="mono">{r.numbers.map(n=>padded(n,999)).join(" · ")}</small></td><td className="money-cell">{money(r.amount_cents)}</td><td>{r.receipt_path?<span className="receipt-tag"><FileText size={14}/> Adjuntado</span>:<span className="receipt-empty">No enviado</span>}</td><td><span className={`status-badge ${r.status}`}>{statusLabel(r.status)}</span></td><td><button className="open-row" onClick={()=>choose(r)} aria-label={`Ver reserva de ${r.buyer_name}`}><Eye size={18}/></button></td></tr>)}
      {!matches.length&&<tr><td colSpan={6} className="no-results">No hay reservas que coincidan con estos filtros.</td></tr>}
    </tbody></table></div><div className="table-footer">{matches.length} operaciones mostradas <span>Solo las confirmadas suman a la recaudación</span></div></div>
    {view&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setView(null)}}><div className="review-modal" role="dialog" aria-modal="true" aria-labelledby="review-title">
      <div className="modal-top"><div><div className="eyebrow gold-text">DETALLE DE RESERVA</div><h2 id="review-title">Verificar transferencia.</h2></div><button onClick={()=>setView(null)} aria-label="Cerrar"><X size={22}/></button></div>
      <div className="modal-section"><span>COMPRADOR</span><strong>{view.buyer_name}</strong><p>{view.buyer_email} · {view.buyer_phone}</p></div>
      <div className="modal-number-summary"><div><span>NÚMEROS</span><strong>{view.numbers.map(n=>padded(n,999)).join(" · ")}</strong></div><div><span>IMPORTE</span><strong>{money(view.amount_cents)}</strong></div></div>
      <div className="modal-section"><span>COMPROBANTE</span>{view.receipt_path?<button className="outline-button" onClick={()=>isDemo?setError("Comprobante de ejemplo") : viewReceipt(view.id)}><Eye size={16}/> Ver comprobante adjunto</button>:<p>El participante todavía no adjuntó comprobante.</p>}</div>
      {view.status==="pending"&&<><div className="review-warning"><Clock3 size={18}/><p>Antes de confirmar, entrá al home banking y comprobá que el importe se acreditó en el CBU del Club. Un archivo adjunto no es prueba suficiente.</p></div>
        <label className="input-label">Referencia de transferencia en el banco<input value={bankRef} onChange={e=>setBankRef(e.target.value)} placeholder="Número de movimiento / referencia bancaria"/></label>
        <label className="verify-check"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> <span>Verifiqué el dinero acreditado en la cuenta del Club.</span></label>
        {error&&<p className="form-error">{error}</p>}
        <div className="modal-actions"><button disabled={busy||isDemo} className="danger-outline" onClick={()=>review("reject")}><XCircle size={17}/> Rechazar y liberar</button><button disabled={busy||isDemo||!checked||bankRef.trim().length<4} className="primary-button" onClick={()=>review("confirm")}><CheckCircle2 size={17}/> Confirmar pago</button></div>
      </>}
      {view.status!=="pending"&&<div className={`alert ${view.status==="confirmed"?"success":"error"}`}>Reserva {statusLabel(view.status).toLowerCase()}. {view.payment_reference&&`Referencia: ${view.payment_reference}`}</div>}
      {view.status==="confirmed"&&!isDemo&&<div style={{marginTop:18,display:"flex",flexDirection:"column",gap:9}}>
        <p style={{fontSize:13,color:"#6f6f6f",lineHeight:1.6,margin:0}}>
          Podés enviarle la confirmación por WhatsApp. Se abrirá el chat del comprador con el mensaje listo para revisar y enviar; no se envía solo.
        </p>
        {whatsappLink?
          <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="outline-button wide"
            style={{borderColor:"#168a56",color:"#147a4a",display:"flex",alignItems:"center",justifyContent:"center",gap:9}}>
            <MessageCircle size={19}/> Enviar confirmación por WhatsApp
          </a>
        :<p role="status" className="hint" style={{margin:0}}>
          No hay un número de WhatsApp válido con código de país. Revisá el teléfono del comprador antes de enviarle la confirmación.
        </p>}
      </div>}
      {view.status==="confirmed"&&!isDemo&&<>
        <p className="resend-email-hint">El envío automático se intenta al confirmar el pago. Si no llegó, podés reenviar el comprobante de participación sin volver a confirmar la transferencia.</p>
        {error&&<p role="alert" className="form-error">{error}</p>}
        <button type="button" disabled={resendBusy} className="outline-button wide" onClick={()=>void resendConfirmation()}>{resendBusy?"Enviando...":"Reenviar correo de confirmación"}</button>
      </>}
      {isDemo&&<p className="hint">Vista demostrativa: acciones de pago desactivadas.</p>}
    </div></div>}
  </>;
}
