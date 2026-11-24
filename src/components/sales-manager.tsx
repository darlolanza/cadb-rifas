"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3, Download, Eye, MessageCircle, Search, X, XCircle } from "lucide-react";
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
  const [selectedNumbers,setSelectedNumbers]=useState<number[]>([]);
  const [recentConfirmation,setRecentConfirmation]=useState<{numbers:number[];amount:number;reservationId:string;url:string|null}|null>(null);
  const [slide,setSlide]=useState(0);
  const reviewInFlight=useRef(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notification,setNotification]=useState<string|null>(null);
  // Una sola fila por reserva original. Las operaciones hijas continúan
  // independientes en la base y la contabilidad; solo se consolidan en la vista.
  const partialGroups=useMemo(()=>{
    const byId=new Map<string,Reservation>(reservations.map(r=>[r.id,r] as const));
    type PartialGroup={
      confirmed:number[];pending:number[];cancelled:number[];
      confirmedAmount:number;pendingAmount:number;confirmedOperations:Reservation[];
    };
    const groups=new Map<string,PartialGroup>();
    for(const item of reservations){
      if(!item.parent_reservation_id||!byId.has(item.parent_reservation_id))continue;
      const id=item.parent_reservation_id;
      const group:PartialGroup=groups.get(id)||{confirmed:[],pending:[],cancelled:[],confirmedAmount:0,pendingAmount:0,confirmedOperations:[]};
      if(item.status==="confirmed"){
        group.confirmed.push(...item.numbers);
        group.confirmedAmount+=Number(item.amount_cents);
        group.confirmedOperations.push(item);
      }else if(item.status==="pending"){
        group.pending.push(...item.numbers);
        group.pendingAmount+=Number(item.amount_cents);
      }else group.cancelled.push(...item.numbers);
      groups.set(id,group);
    }
    for(const [id,group] of groups){
      const root=byId.get(id);
      if(!root)continue;
      if(root.status==="pending"){group.pending.push(...root.numbers);group.pendingAmount+=Number(root.amount_cents);}
      else if(root.status==="confirmed"){
        group.confirmed.push(...root.numbers);
        group.confirmedAmount+=Number(root.amount_cents);
        group.confirmedOperations.push(root);
      }else group.cancelled.push(...root.numbers);
      for(const numbers of [group.confirmed,group.pending,group.cancelled])numbers.sort((a,b)=>a-b);
    }
    return groups;
  },[reservations]);
  const groupFor=(r:Reservation)=>partialGroups.get(r.parent_reservation_id||r.id);
  const matches=useMemo(()=>reservations.filter(r=>{
    if(r.parent_reservation_id&&reservations.some(root=>root.id===r.parent_reservation_id))return false;
    const group=partialGroups.get(r.id);
    const eligible=status==="all"||(status==="pending"?(group?group.pending.length>0:r.status==="pending"):status==="confirmed"?(group?group.confirmed.length>0:r.status==="confirmed"):r.status==="rejected"&&(!group||group.cancelled.length>0));
    const numbers=group?[...group.confirmed,...group.pending,...group.cancelled]:r.numbers;
    return eligible&&(raffleId==="all"||r.raffle_id===raffleId)&&(
      r.buyer_name.toLowerCase().includes(query.toLowerCase())||
      r.buyer_email.toLowerCase().includes(query.toLowerCase())||
      numbers.join(" ").includes(query));
  }),[query,status,raffleId,reservations,partialGroups]);
  const ticketText=(numbers:number[])=>numbers.map(n=>padded(n,999)).join(" · ");
  const remainingPartial=!!view&&view.status==="pending"&&!!groupFor(view);
  const lastPending=!!view&&remainingPartial&&view.numbers.length===1;
  const viewedGroup=view?groupFor(view):undefined;
  const canConfirm=checked&&bankRef.trim().length>=4&&selectedNumbers.length>0&&!busy&&!isDemo;
  const statusLabel=(s:string)=>s==="pending"?"Pendiente":s==="confirmed"?"Confirmado":"Rechazado";
  const choose=(r:Reservation)=>{setView(r);setBankRef("");setChecked(false);setSlide(0);setError("");setRecentConfirmation(null);setSelectedNumbers(r.status==="pending"&&r.numbers.length===1?[...r.numbers]:[]);};
  async function review(action:"confirm"|"reject"){
    if(!view||reviewInFlight.current)return;
    if(action==="reject" && !window.confirm(`¿Cancelar y liberar los números pendientes ${view.numbers.map(n=>padded(n,999)).join(" · ")}?\nLos números ya confirmados no se modifican.`))return;
    if(action==="confirm"&&selectedNumbers.length===0){setError("Elegí al menos un número para confirmar.");return;}
    reviewInFlight.current=true;
    setBusy(true);setSlide(0);setError("");
    try{
      const response=await fetch(`/api/admin/reservas/${view.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,payment_reference:bankRef,verified:checked,numbers:action==="confirm"?selectedNumbers:undefined})});
      const result=await response.json();if(!response.ok)throw new Error(result.error || "Error de revisión");
      if(action==="confirm"){
        const confirmedNumbers:number[]=result.confirmed_numbers??selectedNumbers;
        const pendingNumbers:number[]=result.pending_numbers??[];
        const confirmedAmount=Number(result.confirmed_amount_cents);
        const link=whatsappConfirmationUrl({
          phone:view.buyer_phone,buyer:view.buyer_name,
          raffle:raffles.find(r=>r.id===view.raffle_id)?.title||"Bono del Club",
          numbers:confirmedNumbers,ticketCount:raffles.find(r=>r.id===view.raffle_id)?.ticket_count||999,
          amount:money(confirmedAmount),
          mode:raffles.find(r=>r.id===view.raffle_id)?.mode||"draw",
          product:raffles.find(r=>r.id===view.raffle_id)?.prize,
          pickupDetails:raffles.find(r=>r.id===view.raffle_id)?.pickup_details
        });
        if(pendingNumbers.length){
          setRecentConfirmation({numbers:confirmedNumbers,amount:confirmedAmount,reservationId:result.confirmed_reservation_id,url:link});
          setNotification(`${confirmedNumbers.length} número(s) confirmado(s) y ${pendingNumbers.length} pendiente(s). Solo se contabilizó el importe acreditado.`);
          setView(prev=>prev?{...prev,numbers:pendingNumbers,amount_cents:Number(result.pending_amount_cents),status:"pending"}:prev);
          setSelectedNumbers(pendingNumbers.length===1?[...pendingNumbers]:[]);
          setBankRef("");setChecked(false);
        }else{
          setRecentConfirmation(null);
          setNotification("Pago confirmado y números vendidos. Podés enviar la confirmación por WhatsApp desde esta reserva.");
          setView(prev=>prev?{...prev,status:"confirmed",numbers:confirmedNumbers,amount_cents:confirmedAmount,payment_reference:bankRef}:prev);
          setSelectedNumbers([]);
        }
      }else{
        setNotification("Los números pendientes se cancelaron y quedaron disponibles. Los ya confirmados no se modificaron.");
        setRecentConfirmation(null);
        setView(null);
      }
      router.refresh();
    }catch(e){setError(e instanceof Error?e.message:"Error");}finally{reviewInFlight.current=false;setBusy(false);}
  }
  const whatsappLink=view?.status==="confirmed" ? whatsappConfirmationUrl({
    phone:view.buyer_phone,
    buyer:view.buyer_name,
    raffle:raffles.find(r=>r.id===view.raffle_id)?.title || "Bono del Club",
    numbers:viewedGroup?.confirmed||view.numbers,
    ticketCount:raffles.find(r=>r.id===view.raffle_id)?.ticket_count || 999,
    amount:money(viewedGroup?.confirmedAmount??view.amount_cents),
          mode:raffles.find(r=>r.id===view.raffle_id)?.mode||"draw",
          product:raffles.find(r=>r.id===view.raffle_id)?.prize,
          pickupDetails:raffles.find(r=>r.id===view.raffle_id)?.pickup_details
  }) : null;
  async function openWhatsappConfirmation(reservationId:string, link:string){
    // Abrir una pestaña desde el clic evita el bloqueo de ventanas emergentes
    // mientras el servidor genera el enlace privado de la reserva.
    const tab=window.open("about:blank","_blank");
    if(tab)tab.opener=null;
    setError("");
    try{
      const response=await fetch(`/api/admin/reservas/${reservationId}/enlace`,{method:"POST"});
      const data=await response.json();
      if(!response.ok||typeof data.url!=="string")throw new Error(data.error||"No se pudo obtener el enlace de la reserva");
      const url=new URL(link);
      const body=url.searchParams.get("text")||"";
      const fullMessage=body+"\n\n*Consultá tu reserva:*\n"+data.url;
      url.searchParams.set("text",fullMessage);
      if(tab)tab.location.href=url.toString();
      else window.location.href=url.toString();
    }catch(e){
      tab?.close();
      setError(e instanceof Error?e.message:"No se pudo preparar el mensaje de WhatsApp");
    }
  }
  async function viewReceipt(id:string){
    const response=await fetch(`/api/admin/comprobantes/${id}`);const data=await response.json();
    if(response.ok)window.open(data.url,"_blank","noopener,noreferrer");else setError(data.error||"No se pudo abrir");
  }
  return <>
    {notification&&<div role="status" className="alert success" style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:18}}>
      <span>{notification}</span>
      <button type="button" aria-label="Cerrar notificación" onClick={()=>setNotification(null)}><X size={17}/></button>
    </div>}
    <div className="table-toolbar"><div className="searchbox"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar comprador, mail o número..." aria-label="Buscar reservas"/></div>
      <select aria-label="Filtrar por bono" value={raffleId} onChange={e=>setRaffleId(e.target.value)}><option value="all">Todos los bonos</option>{raffles.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select>
      <select aria-label="Filtrar por estado" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Todos los estados</option><option value="pending">Pendientes</option><option value="confirmed">Confirmados</option><option value="rejected">Rechazados</option></select>
      <a className={`outline-button ${isDemo?"disabled-link":""}`} href={isDemo?"#":`/api/admin/exportar${raffleId!=="all"?`?rifa=${encodeURIComponent(raffleId)}`:""}`} onClick={e=>isDemo&&e.preventDefault()}><Download size={16}/> Exportar CSV</a>
    </div>
    <div className="panel table-panel"><div className="table-scroll"><table className="sales-table"><thead><tr><th>COMPRADOR</th><th>BONO / NÚMEROS</th><th>IMPORTE</th><th>COMPROBANTE / PAGO</th><th>ESTADO</th><th></th></tr></thead><tbody>
      {matches.map(r=>{
        const group=groupFor(r);
        const groupPending=group?.pending||(r.status==="pending"?r.numbers:[]);
        const groupConfirmed=group?.confirmed||(r.status==="confirmed"?r.numbers:[]);
        const groupCancelled=group?.cancelled||(r.status==="rejected"?r.numbers:[]);
        const totalAmount=group?group.confirmedAmount+group.pendingAmount:Number(r.amount_cents);
        const groupState=group?(group.pending.length?"pending":group.confirmed.length?"confirmed":"rejected"):r.status;
        const statusText=group?.pending.length&&group.confirmed.length?"Parcial · pendiente":group?.cancelled.length&&group.confirmed.length?"Parcial · liberado":statusLabel(groupState);
        const rowTone=groupPending.length?"split-sale-pending":groupConfirmed.length?"split-sale-processed":"split-sale-rejected";
        return <tr key={r.id} className={`split-sale-row ${rowTone}`}>
          <td><strong>{r.buyer_name}</strong><small>{r.buyer_email}</small></td>
          <td className="sale-ticket-cell">
            <strong>{raffles.find(x=>x.id===r.raffle_id)?.title||"Bono"}</strong>
            <div className="sale-split-details">
              <span className={`sale-split-tag ${group?"is-split":"is-single"}`}>
                {group?(<><CheckCircle2 size={13}/> {groupPending.length?"Compra parcialmente confirmada":"Compra dividida · resuelta"}</>)
                :groupState==="confirmed"?(<><CheckCircle2 size={13}/> Compra confirmada</>)
                :groupState==="pending"?(<><Clock3 size={13}/> Reserva pendiente</>)
                :(<><XCircle size={13}/> Reserva liberada</>)}
              </span>
              {!!groupConfirmed.length&&<span className="sale-split-line confirmed"><CheckCircle2 size={15}/> <strong>{groupConfirmed.length===1?"Confirmado:":"Confirmados:"}</strong> {ticketText(groupConfirmed)}</span>}
              {!!groupPending.length&&<span className="sale-split-line pending"><Clock3 size={15}/> <strong>{groupPending.length===1?"Pendiente:":"Pendientes:"}</strong> {ticketText(groupPending)}</span>}
              {!!groupCancelled.length&&<span className="sale-split-line cancelled"><XCircle size={15}/> <strong>{groupCancelled.length===1?"Liberado:":"Liberados:"}</strong> {ticketText(groupCancelled)}</span>}
            </div>
          </td>
          <td className="money-cell">
            <strong>{money(totalAmount)}</strong>
            {group&&group.pendingAmount>0&&group.confirmedAmount>0&&<div className="split-money-breakdown">
              <span>{money(group.confirmedAmount)} acreditados</span>
              <span>{money(group.pendingAmount)} pendientes</span>
            </div>}
          </td>
          <td>{group?.confirmedAmount&&group?.pendingAmount?
            <div className="split-payment-result"><span className="receipt-tag"><CheckCircle2 size={14}/> Parcial recibido</span><small>Resta verificar {money(group.pendingAmount)}</small></div>
            :groupState==="confirmed"?<span className="receipt-tag" title="Pago acreditado y validado por el administrador"><CheckCircle2 size={14}/> {group?.cancelled.length?"Parcial recibido":"Recibido"}</span>
            :groupState==="rejected"?<span className="receipt-empty">{group?.confirmed.length?"Parcial recibido · resto liberado":"Rechazado"}</span>
            :<span className="receipt-empty">{r.receipt_path?"Adjuntado · por validar":"Pendiente de validar"}</span>}</td>
          <td><span className={`status-badge ${groupState}`}>{statusText}</span></td>
          <td><button className="open-row" onClick={()=>choose(r)} title={groupPending.length?"Resolver números pendientes":"Ver detalle de reserva"} aria-label={groupPending.length?`Resolver números pendientes de ${r.buyer_name}`:`Ver reserva de ${r.buyer_name}`}><Eye size={18}/></button></td>
        </tr>;
      })}
      {!matches.length&&<tr><td colSpan={6} className="no-results">No hay reservas que coincidan con estos filtros.</td></tr>}
    </tbody></table></div><div className="table-footer">{matches.length} operaciones mostradas <span>Solo las confirmadas suman a la recaudación</span></div></div>
    {view&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setView(null)}}><div className="review-modal" role="dialog" aria-modal="true" aria-labelledby="review-title">
      <div className="modal-top"><div><div className="eyebrow gold-text">DETALLE DE RESERVA</div><h2 id="review-title">{lastPending?`Resolver número ${padded(view.numbers[0],999)}`:remainingPartial?"Resolver números pendientes":"Verificar transferencia."}</h2></div><button onClick={()=>setView(null)} aria-label="Cerrar"><X size={22}/></button></div>
      <div className="modal-section"><span>COMPRADOR</span><strong>{view.buyer_name}</strong><p>{view.buyer_email} · {view.buyer_phone}</p></div>
      <div className="sale-split-modal-summary">
        <div className="sale-split-modal-title">
          {viewedGroup?.pending.length||view.status==="pending"?<Clock3 size={20}/>:viewedGroup?.confirmed.length||view.status==="confirmed"?<CheckCircle2 size={20}/>:<XCircle size={20}/>}
          <strong>{remainingPartial?(lastPending?"Queda un número por resolver":"Quedan números por resolver"):viewedGroup?"Estado consolidado de la compra":view.status==="pending"?"Reserva pendiente":view.status==="confirmed"?"Compra confirmada":"Reserva liberada"}</strong>
        </div>
        <div className="sale-split-modal-numbers">
          {!!(viewedGroup?.confirmed.length||(view.status==="confirmed"?view.numbers.length:0))&&<div className="done"><span><CheckCircle2 size={16}/> CONFIRMADOS</span><strong>{ticketText(viewedGroup?.confirmed||view.numbers)}</strong><small>{money(viewedGroup?.confirmedAmount??view.amount_cents)} acreditados</small></div>}
          {!!(viewedGroup?.pending.length||(view.status==="pending"?view.numbers.length:0))&&<div className="to-do"><span><Clock3 size={16}/> PENDIENTES</span><strong>{ticketText(viewedGroup?.pending||view.numbers)}</strong><small>{money(viewedGroup?.pendingAmount??view.amount_cents)} por verificar</small></div>}
          {!!(viewedGroup?.cancelled.length||(view.status==="rejected"?view.numbers.length:0))&&<div className="released"><span><XCircle size={16}/> LIBERADOS</span><strong>{ticketText(viewedGroup?.cancelled||view.numbers)}</strong></div>}
        </div>
        <p>{remainingPartial?"Los números ya confirmados no se modificarán. Solo podés confirmar o liberar los pendientes.":viewedGroup?"El detalle reúne todas las confirmaciones de esta reserva original.":"Estado de los números de esta reserva."}</p>
      </div>
      <div className="modal-number-summary"><div><span>{remainingPartial?"NÚMEROS POR RESOLVER":viewedGroup?"NÚMEROS CONFIRMADOS":"NÚMEROS"}</span><strong>{ticketText(viewedGroup&&!remainingPartial?viewedGroup.confirmed:view.numbers)}</strong></div><div><span>{remainingPartial?"IMPORTE PENDIENTE":viewedGroup?"IMPORTE ACREDITADO":"IMPORTE"}</span><strong>{money(viewedGroup&&!remainingPartial?viewedGroup.confirmedAmount:view.amount_cents)}</strong></div></div>
      {recentConfirmation&&view.status==="pending"&&<div className="partial-confirmed-notice" role="status">
        <CheckCircle2 size={20}/><div><strong>{recentConfirmation.numbers.map(n=>padded(n,999)).join(" · ")} · Recibidos</strong>
        <p>{money(recentConfirmation.amount)} acreditados. El resto sigue reservado y pendiente.</p>
        {recentConfirmation.url&&<button type="button" className="partial-confirmation-whatsapp" onClick={()=>void openWhatsappConfirmation(recentConfirmation.reservationId,recentConfirmation.url!)}><MessageCircle size={16}/> Enviar confirmación por WhatsApp</button>}
        </div>
      </div>}
      <div className="modal-section"><span>COMPROBANTE / PAGO</span>
        {view.status==="confirmed"?<p><CheckCircle2 size={16} style={{verticalAlign:"middle",color:"#387e4c"}}/> {viewedGroup?"Números confirmados · pagos validados por el administrador.":"Recibido · pago validado por el administrador."}</p>
         :view.status==="rejected"?<p>{viewedGroup?.confirmed.length?"El saldo restante fue liberado. Los números confirmados siguen vendidos.":"Pago rechazado."}</p>
         :<p>Pendiente de validación. Revisá la transferencia acreditada y el comprobante recibido por WhatsApp.</p>}
        {view.receipt_path&&<button className="outline-button" onClick={()=>isDemo?setError("Comprobante de ejemplo") : viewReceipt(view.id)}><Eye size={16}/> Ver comprobante adjunto en la web</button>}
      </div>
      {view.status==="pending"&&<>
        <fieldset className="payment-number-fieldset" disabled={busy||isDemo}>
          <legend>{remainingPartial?"Seleccioná los números pendientes a confirmar":"Números que vas a confirmar"}</legend>
          <p>{lastPending?"El número restante ya está seleccionado. Verificá el pago antes de confirmarlo.":"Elegí únicamente los números cuyo pago ya se acreditó. Los demás seguirán pendientes."}</p>
          <div className="payment-number-selection">
            {view.numbers.map(number=><label key={number} className={`payment-number-choice ${selectedNumbers.includes(number)?"selected":""}`}>
              <input type="checkbox" checked={selectedNumbers.includes(number)}
                onChange={event=>setSelectedNumbers(prev=>event.target.checked?[...prev,number].sort((a,b)=>a-b):prev.filter(n=>n!==number))}/>
              <span>{padded(number,raffles.find(r=>r.id===view.raffle_id)?.ticket_count||999)}</span>
            </label>)}
          </div>
          {view.numbers.length>1&&<button type="button" className="payment-select-all" onClick={()=>setSelectedNumbers(selectedNumbers.length===view.numbers.length?[]:[...view.numbers])}>
            {selectedNumbers.length===view.numbers.length?"Quitar selección":"Seleccionar todos"}
          </button>}
          <div className="payment-partial-summary">
            <span>A confirmar: <strong>{selectedNumbers.length} · {money(selectedNumbers.length*(Number(view.amount_cents)/view.numbers.length))}</strong></span>
            <span>Seguirán pendientes: <strong>{view.numbers.length-selectedNumbers.length} · {money((view.numbers.length-selectedNumbers.length)*(Number(view.amount_cents)/view.numbers.length))}</strong></span>
          </div>
        </fieldset>
        <div className="review-warning"><Clock3 size={18}/><p>Antes de confirmar, entrá al home banking y comprobá que el importe se acreditó en el CBU del Club. Un archivo adjunto no es prueba suficiente.</p></div>
        <label className="input-label">Referencia de transferencia en el banco<input value={bankRef} onChange={e=>setBankRef(e.target.value)} placeholder="Número de movimiento / referencia bancaria"/></label>
        <label className="verify-check"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> <span>Verifiqué el dinero acreditado en la cuenta del Club.</span></label>
        {error&&<p className="form-error">{error}</p>}
        <div className="modal-actions">
          <button type="button" disabled={busy||isDemo} className="danger-outline" onClick={()=>review("reject")}><XCircle size={17}/> {lastPending?`Liberar ${padded(view.numbers[0],999)}`:"Cancelar pendientes y liberar"}</button>
        </div>
        {lastPending?<div className="payment-remaining-action">
          <button type="button" className="payment-remaining-confirm" disabled={!canConfirm} onClick={()=>void review("confirm")}><CheckCircle2 size={19}/> Confirmar {padded(view.numbers[0],999)}</button>
          <small>Se confirmará exclusivamente este número cuando hayas verificado la acreditación bancaria.</small>
        </div>:<div className={`payment-verify-slider ${busy?"is-busy":""}`}>
          <div className="payment-verify-slider-head"><CheckCircle2 size={19}/> <strong>Validar pago y marcar como recibido</strong></div>
          <p>Deslizá al final para confirmar únicamente los números seleccionados. Los demás seguirán pendientes.</p>
          <div className="payment-verify-track">
            <span aria-hidden="true">Deslizá para confirmar <span>→</span></span>
            <input type="range" min="0" max="100" step="1" value={slide}
              aria-label="Deslizar para confirmar el pago acreditado"
              disabled={busy||isDemo||!checked||bankRef.trim().length<4||selectedNumbers.length===0}
              onChange={event=>setSlide(Number(event.target.value))}
              onPointerUp={event=>{
                if(Number(event.currentTarget.value)>=95 && !busy && !reviewInFlight.current)void review("confirm");
                else setSlide(0);
              }}
              onTouchEnd={event=>{
                if(Number(event.currentTarget.value)>=95 && !busy && !reviewInFlight.current)void review("confirm");
                else setSlide(0);
              }}
              onKeyUp={event=>{
                if((event.key==="ArrowRight"||event.key==="End"||event.key==="Enter"||event.key===" ")&&Number(event.currentTarget.value)>=95&&!busy&&!reviewInFlight.current)void review("confirm");
              }}
              onBlur={()=>{if(!busy)setSlide(0);}}
              style={{background:`linear-gradient(to right,#238956 ${slide}%,#e9e9e9 ${slide}%)`}}
            />
          </div>
          {!checked||bankRef.trim().length<4?<small>Para activar el control, seleccioná números, ingresá la referencia bancaria y marcá la verificación.</small>:<small>El pago se confirma solamente al completar el deslizamiento.</small>}
        </div>}
      </>}
      {view.status!=="pending"&&<div className={`alert ${view.status==="confirmed"?"success":"error"}`}>Reserva {statusLabel(view.status).toLowerCase()}. {view.payment_reference&&`Referencia: ${view.payment_reference}`}</div>}
      {remainingPartial&&!recentConfirmation&&!isDemo&&!!viewedGroup?.confirmedOperations.length&&<div className="split-resend-confirmation">
        <p>Los números ya acreditados se pueden volver a confirmar al comprador por WhatsApp, con su enlace privado.</p>
        <button type="button" className="outline-button wide" onClick={()=>{
          const paid=viewedGroup.confirmedOperations[0];
          const link=whatsappConfirmationUrl({
            phone:view.buyer_phone,buyer:view.buyer_name,
            raffle:raffles.find(r=>r.id===view.raffle_id)?.title||"Bono del Club",
            numbers:viewedGroup.confirmed,
            ticketCount:raffles.find(r=>r.id===view.raffle_id)?.ticket_count||999,
            amount:money(viewedGroup.confirmedAmount),
          mode:raffles.find(r=>r.id===view.raffle_id)?.mode||"draw",
          product:raffles.find(r=>r.id===view.raffle_id)?.prize,
          pickupDetails:raffles.find(r=>r.id===view.raffle_id)?.pickup_details
          });
          if(link)void openWhatsappConfirmation(paid.id,link);
          else setError("El comprador no tiene un WhatsApp válido.");
        }}><MessageCircle size={17}/> Enviar confirmación de números pagados</button>
      </div>}
      {view.status==="confirmed"&&!isDemo&&<div style={{marginTop:18,display:"flex",flexDirection:"column",gap:9}}>
        <p style={{fontSize:13,color:"#6f6f6f",lineHeight:1.6,margin:0}}>
          Podés enviarle la confirmación por WhatsApp. Se abrirá el chat del comprador con el mensaje listo para revisar y enviar; no se envía solo.
        </p>
        {whatsappLink?
          <button type="button" onClick={()=>void openWhatsappConfirmation(view.id,whatsappLink)} className="outline-button wide"
            style={{borderColor:"#168a56",color:"#147a4a",display:"flex",alignItems:"center",justifyContent:"center",gap:9}}>
            <MessageCircle size={19}/> Enviar confirmación por WhatsApp
          </button>
        :<p role="status" className="hint" style={{margin:0}}>
          No hay un número de WhatsApp válido con código de país. Revisá el teléfono del comprador antes de enviarle la confirmación.
        </p>}
      </div>}
      {view.status==="confirmed"&&error&&<p role="alert" className="form-error">{error}</p>}{recentConfirmation&&error&&<p role="alert" className="form-error">{error}</p>}
      {isDemo&&<p className="hint">Vista demostrativa: acciones de pago desactivadas.</p>}
    </div></div>}
  </>;
}
