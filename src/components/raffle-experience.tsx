"use client";
import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import Link from "next/link";
import { PublicDrawSection } from "@/components/public-draw";
import { AlertCircle, ArrowDown, ArrowLeft, ArrowRight, Check, Clock3, Copy, Info, LockKeyhole, RefreshCcw, ShieldCheck, Ticket, Trophy, X } from "lucide-react";
import type { PublicRaffle, PublicPrize, Ticket as TicketType } from "@/lib/types";
import { dateAR, demoMode, money, padded } from "@/lib/format";

declare global { interface Window { turnstile?: { render: (element: HTMLElement, options: {sitekey:string, callback:(token:string)=>void,"expired-callback":()=>void}) => string; reset: (widgetId?:string)=>void } } }
export function RaffleExperience({initial, isDemo}: {initial: PublicRaffle; isDemo:boolean}) {
  const {raffle,bank} = initial;
  const isSale=raffle.mode==="sale";
  const isClosed=raffle.status!=="published";
  const [tickets, setTickets] = useState<TicketType[]>(initial.tickets);
  const [prizes,setPrizes] = useState<PublicPrize[]>(initial.prizes||[]);
  const [selected, setSelected] = useState<number[]>([]);
  const [conflicts,setConflicts]=useState<number[]>([]);
  const [gridVisible,setGridVisible]=useState(false);
  const [checkoutReached,setCheckoutReached]=useState(false);
  const selectedRef=useRef<number[]>([]);
  const busyRef=useRef(false);
  const widgetRef=useRef<string|undefined>(undefined);
  const refreshSequence=useRef(0);
  const [filter, setFilter] = useState<"all"|"available">("all");
  const [name,setName] = useState("");
  const [email,setEmail] = useState("");
  const [phone,setPhone] = useState("");
  const [captcha,setCaptcha] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const captchaRoot = useRef<HTMLDivElement|null>(null);
  const captchaSite = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
  const sold = tickets.filter(t=>t.status==="sold").length;
  const reserved = tickets.filter(t=>t.status==="reserved").length;
  const available = tickets.filter(t=>t.status==="available").length;
  const max = raffle.ticket_count;
  const selectionLabel = `${selected.length} ${isSale?(selected.length===1?"unidad seleccionada":"unidades seleccionadas"):(selected.length===1?"número seleccionado":"números seleccionados")}`;
  const selectionTotal=money(selected.length * raffle.price_cents);
  const mobileSelectionVisible=!isClosed&&!checkoutReached&&(gridVisible||selected.length>0||conflicts.length>0);
  useEffect(()=>{
    if(isClosed)return;
    let frame=0;
    const update=()=>{
      frame=0;
      if(!window.matchMedia("(max-width:700px)").matches){setGridVisible(false);setCheckoutReached(false);return;}
      const grid=document.getElementById("numeros")?.getBoundingClientRect();
      const checkout=document.getElementById("datos-reserva")?.getBoundingClientRect();
      const limit=Math.max(0,window.innerHeight-125);
      setGridVisible(!!grid&&grid.top<limit&&grid.bottom>0);
      setCheckoutReached(!!checkout&&checkout.top<limit);
    };
    const schedule=()=>{if(!frame)frame=window.requestAnimationFrame(update);};
    update();
    window.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("resize",schedule);
    return ()=>{window.removeEventListener("scroll",schedule);window.removeEventListener("resize",schedule);if(frame)window.cancelAnimationFrame(frame);};
  },[isClosed]);
  function continueToCheckout(){
    const target=document.getElementById("datos-reserva");
    if(target){target.focus({preventScroll:true});target.scrollIntoView({block:"start"});}
  }
  async function refresh(force=false) {
    if(busyRef.current&&!force)return [] as number[];
    const sequence=++refreshSequence.current;
    try {
      const response = await fetch(`/api/rifas/${raffle.slug}`, { cache: "no-store" });
      if (response.ok && sequence===refreshSequence.current && (!busyRef.current||force)) {
        const data = await response.json() as PublicRaffle;
        setTickets(data.tickets);
        setPrizes(data.prizes||[]);
        const before=selectedRef.current;
        const lost=before.filter(n=>!data.tickets.some(t=>t.number===n&&t.status==="available"));
        if(lost.length){
          const remaining=before.filter(n=>!lost.includes(n));
          selectedRef.current=remaining;setSelected(remaining);
          setConflicts(previous=>Array.from(new Set([...previous,...lost])).sort((a,b)=>a-b));
        }
        return lost;
      }
    } catch { /* Keep visible last-known state if offline */ }
    return [] as number[];
  }
  useEffect(()=>{ const id=setInterval(()=>void refresh(),15000); return ()=>clearInterval(id); }, [raffle.slug]);
  function toggle(number:number) {
    if(busyRef.current)return;
    setError("");
    const before=selectedRef.current;
    const next=before.includes(number)?before.filter(n=>n!==number):before.length>=20?before:[...before,number].sort((a,b)=>a-b);
    selectedRef.current=next;setSelected(next);setConflicts(previous=>previous.filter(n=>n!==number));
  }
  async function reserve(event:React.FormEvent) {
    event.preventDefault(); if(busyRef.current)return;setError("");
    if (isDemo) return setError("Estás viendo una demostración. Conectá Neon y publicá un bono real para recibir reservas.");
    if(isClosed)return setError("Las reservas de este bono están cerradas.");
    if (!bank?.cbu) return setError("El organizador todavía no configuró el CBU de cobro.");
    if (!selected.length) return setError("Elegí al menos un número.");
    busyRef.current=true;setBusy(true);
    try {
      const response = await fetch("/api/reservas", { method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        raffle_id:raffle.id,numbers:selectedRef.current,buyer_name:name,buyer_email:email,buyer_phone:phone,captcha,company:""
      }) });
      const data = await response.json();
      if (!response.ok) {
        const lost=await refresh(true);
        if(!lost.length||response.status!==409)setError(data.error || "No se pudo reservar");
        setCaptcha("");if(widgetRef.current!==undefined)window.turnstile?.reset(widgetRef.current);
        return;
      }
      window.location.href = data.redirect;
    } catch { setError("No se pudo conectar. Volvé a intentarlo.");setCaptcha("");if(widgetRef.current!==undefined)window.turnstile?.reset(widgetRef.current); }
    finally {busyRef.current=false;setBusy(false);}
  }
  return <>
    <div className={`public-surface campaign-detail${mobileSelectionVisible?" has-mobile-selection":""}`}>
      <div className="container breadcrumb"><Link href="/"><ArrowLeft size={15}/> Todos los bonos</Link><span>/</span><span>{raffle.title}</span></div>
      <div className="container raffle-layout">
        <div className="raffle-main">
          <div className="campaign-overview">
            <header className="detail-hero">
              {raffle.image_url ? <img src={raffle.image_url} alt={raffle.prize}/> : <div className="detail-ball" aria-hidden="true"><span className="detail-ball-label">JUGAMOS<br/>TODOS</span><div className="detail-ball-shape"/></div>}
              <div className="campaign-title-block">
                <div className="eyebrow">{isSale?"VENTA SOLIDARIA":"BONO CONTRIBUCIÓN"}</div>
                <h1>{raffle.title}</h1>
              </div>
              <div className="campaign-hero-bottom">
                <a className="overlay-label prize-shortcut" href="#informacion-campania" aria-label={isSale?"Ver producto, retiro y condiciones":`Ver los ${prizes.length||1} premios y condiciones`}>
                  {isSale?<Ticket size={15} aria-hidden="true"/>:<Trophy size={15} aria-hidden="true"/>}
                  {!isSale&&prizes.length>0?<span className="hero-prize-preview">
                    {prizes.slice(0,3).map(p=><span key={p.ordinal} className="hero-prize-line"><b>{p.ordinal}º</b> <span>{p.title}</span></span>)}
                    {prizes.length>3&&<span className="hero-prize-more">+ {prizes.length-3} {prizes.length-3===1?"premio más":"premios más"} · Ver todos</span>}
                  </span>:<span>{raffle.prize}</span>}<ArrowDown size={13} aria-hidden="true"/>
                </a>
                {!isClosed&&available>0&&<a className="primary-button campaign-choose" href="#numeros">{isSale?"Elegir productos":"Elegir números"}<ArrowDown size={19} aria-hidden="true"/></a>}
              </div>
            </header>
            <div className={`detail-stats${isSale?" detail-stats--sale":""}`}>
              <div><small>{isSale?"PRECIO POR UNIDAD":"VALOR POR NÚMERO"}</small><strong>{money(raffle.price_cents)}</strong></div>
              {!isSale&&<div><small>FECHA DEL SORTEO</small><strong>{dateAR(raffle.draw_at)}</strong></div>}
              <div className="detail-stat-secondary"><small>{isSale?"UNIDADES TOTALES":"NÚMEROS TOTALES"}</small><strong>{raffle.ticket_count.toLocaleString("es-AR")}</strong></div>
            </div>
            <div className="campaign-intro">
              <p>{raffle.summary}</p>
              <span className="small-outline-chip"><ShieldCheck size={15}/> Organiza el Club</span>
            </div>
          </div>
          <section className="story-section"><div className="section-kicker"><span/> {isSale?"PRODUCTOS QUE SUMAN":"UNA CAUSA PARA COMPARTIR"}</div><h2>{isSale?<>Tu compra<br/><em>ayuda al Club.</em></>:<>Tu participación<br/><em>hace la diferencia.</em></>}</h2><p>{raffle.description}</p></section>
          <section className="number-section" id="numeros" tabIndex={-1}>
            <div className="section-kicker"><span/> {isSale?"SELECCIONÁ TUS UNIDADES":"SELECCIONÁ TUS NÚMEROS"}</div>
            <div className="num-header"><div><h2>{isSale?"Elegí tus promociones.":"Elegí tu suerte."}</h2><p>{isSale?"Cada número identifica una unidad de la promoción. Seleccioná tantas como quieras.":"Los números en amarillo están disponibles para seleccionar."}</p></div><button type="button" className="refresh-btn" onClick={()=>void refresh()}><RefreshCcw size={16}/> Actualizar</button></div>
            <div className="number-summary"><div><strong>{sold}</strong><small>{isSale?"Unidades vendidas":"Vendidos"}</small></div><div><strong>{reserved}</strong><small>Reservados</small></div><div><strong>{available}</strong><small>Disponibles</small></div></div>
            <div className="progress big-progress"><i style={{width:`${(sold / Math.max(1,max))*100}%`}}/></div>
            <div className="number-toolbar"><div className="legend"><span><i className="legend-dot available"/> Disponible</span><span><i className="legend-dot picked"/> Seleccionado</span><span><i className="legend-dot busy-dot"/> Reservado</span><span><i className="legend-dot sold-dot"/> Vendido</span></div><div className="filter-pills"><button type="button" className={filter==="all"?"active":""} onClick={()=>setFilter("all")}>Todos</button><button type="button" className={filter==="available"?"active":""} onClick={()=>setFilter("available")}>Disponibles</button></div></div>
            <div className="number-grid">
              {tickets.filter(t=>filter==="all" || t.status==="available").map(t=><button key={t.number} type="button" aria-pressed={selected.includes(t.number)} disabled={t.status!=="available"||isClosed||busy} title={t.status==="reserved" ? "Reservado" : t.status==="sold" ? "Vendido" : `Número ${t.number}`} className={`number-item ${t.status} ${selected.includes(t.number)?"selected":""}`} onClick={()=>toggle(t.number)}>{padded(t.number,max)}</button>)}
            </div>
            <div className="grid-footnote"><Info size={14}/> {isSale?"Cada número identifica una compra. El Club verifica el pago manualmente y la confirmación puede demorar.":"El Club verifica las transferencias manualmente. La confirmación puede demorar."}</div>
          </section>
          <section className="legal-section" id="informacion-campania" tabIndex={-1}><h3>{isSale?"Producto, retiro y condiciones":"Premios y condiciones del sorteo"}</h3>
            {!isSale&&<p><strong>Autorización:</strong> {raffle.permit_ref || "Pendiente"}</p>}
            {isSale||!prizes.length?<p><strong>{isSale?"Producto":"Premio"}:</strong> {raffle.prize}</p>:<ol className="campaign-prize-details">{prizes.map(prize=><li key={prize.ordinal}>
              {prize.image_url&&<img src={prize.image_url} alt="" loading="lazy" width={80} height={80}/>}
              <div className="campaign-prize-copy"><small>PREMIO {prize.ordinal}</small><strong>{prize.title}</strong>{prize.description&&<p>{prize.description}</p>}</div>
            </li>)}</ol>}
            {isSale&&<p className="pickup-information"><strong>¿Dónde y cuándo retirar?</strong><span>{raffle.pickup_details}</span></p>}
            <p><strong>Condiciones:</strong> {raffle.terms || "Consultá las condiciones con el organizador."}</p></section>
        </div>
        <aside className="buy-aside" id="reservar">
          {isClosed && !isSale && <PublicDrawSection raffle={raffle} prizes={prizes}/>}
          {!isClosed && <>
          <div className="buy-card" id="datos-reserva" tabIndex={-1}><div className="buy-card-top"><div className="eyebrow gold-text">{isSale?"PEDIDO ONLINE":"RESERVA ONLINE"}</div><h2>Tu selección.</h2><p>{isSale?"Seleccioná tus promociones, reservá las unidades y transferí al CBU del Club.":"Reservá tus números y transferí al CBU del Club."}</p></div>
            {conflicts.length>0&&<section role="alert" style={{margin:"0 20px 14px",border:"1px solid #e4c574",background:"#fffaf0",borderRadius:8,padding:14,color:"#29241b"}}><div style={{display:"flex",gap:9,alignItems:"flex-start"}}><AlertCircle size={20} style={{flexShrink:0,color:"#966a10"}}/><div><strong>{conflicts.length===1?"Un número dejó de estar disponible":"Algunos números dejaron de estar disponibles"}</strong><p style={{margin:"6px 0 10px",fontSize:12,lineHeight:1.5}}>{selected.length?"Conservamos el resto de tu selección y tus datos. Revisá el nuevo importe antes de reservar.":"Elegí otros números para continuar. Conservamos tus datos."}</p></div></div><div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:10}}>{conflicts.map(n=><span key={n} style={{background:"#fce8e8",color:"#a61c1c",padding:"5px 9px",borderRadius:4,textDecoration:"line-through",fontWeight:700}}>{padded(n,max)}</span>)}{selected.map(n=><span key={n} style={{background:"#fff0be",padding:"5px 9px",borderRadius:4,fontWeight:700}}>{padded(n,max)}</span>)}</div><button type="button" className="outline-button wide" onClick={()=>{setConflicts([]);if(!selected.length)document.getElementById("numeros")?.scrollIntoView({block:"start",behavior:"smooth"});}}>{selected.length?"Continuar con mi selección":"Elegir otros números"}</button></section>}
            <div className="selection-display">{selected.length ? <div className="selected-list">{selected.map(n=><button key={n} onClick={()=>toggle(n)} type="button">{padded(n,max)} <X size={13}/></button>)}</div> : <div className="no-selection"><Ticket size={30}/><span>{isSale?"Todavía no elegiste productos":"Todavía no elegiste números"}</span><a href="#numeros">{isSale?"Ver promociones disponibles":"Ver números disponibles"} <ArrowRight size={14}/></a></div>}</div>
            <div className="order-total"><span>{selected.length} {isSale?(selected.length===1?"unidad":"unidades"):(selected.length===1?"número":"números")}</span><strong>{money(selected.length * raffle.price_cents)}</strong></div>
            <form onSubmit={reserve} className="buy-form"><div className="form-head">TUS DATOS</div>
              <h2 className="mobile-checkout-heading">Tus datos.</h2>
              <div className="mobile-checkout-summary">
                <div className="mobile-checkout-summary-top"><span>{selected.length?selectionLabel:isSale?"Todavía no elegiste productos":"Todavía no elegiste números"}</span><strong>{selectionTotal}</strong></div>
                {selected.length>0&&<div className="mobile-checkout-numbers">{selected.map(n=><span key={n}>{padded(n,max)}</span>)}</div>}
                <a href="#numeros">{selected.length?"Editar selección":isSale?"Elegir productos":"Elegir números"} <ArrowRight size={14} aria-hidden="true"/></a>
              </div>
              <label>Nombre y apellido<input required autoComplete="name" minLength={3} maxLength={120} placeholder="Tu nombre completo" value={name} onChange={e=>setName(e.target.value)}/></label>
              <label>Correo electrónico<input required autoComplete="email" type="email" placeholder="nombre@correo.com" value={email} onChange={e=>setEmail(e.target.value)}/></label>
              <label>WhatsApp<input required autoComplete="tel" type="tel" minLength={7} placeholder="+54 9 ..." value={phone} onChange={e=>setPhone(e.target.value)}/></label>
              <input type="text" autoComplete="off" tabIndex={-1} style={{position:"absolute",left:"-9999px"}} aria-hidden="true" name="company"/>
              {captchaSite && <><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onLoad={()=>{
                if (captchaRoot.current && window.turnstile) widgetRef.current=window.turnstile.render(captchaRoot.current,{sitekey:captchaSite,callback:setCaptcha,"expired-callback":()=>setCaptcha("")});
              }}/><div ref={captchaRoot} className="captcha-root"/></>}
              {error && <p className="form-error" role="alert">{error}</p>}
              <button type="submit" className="primary-button wide" disabled={busy || conflicts.length>0 || selected.length===0 || isDemo || isClosed || (!!captchaSite&&!captcha)}>{busy?"Reservando...":isClosed?"Reservas cerradas":isDemo?"Reserva desactivada · Demo":isSale?"Reservar productos":"Reservar números"}<ArrowRight size={17}/></button>
            </form><div className="card-foot"><LockKeyhole size={15}/> No se cobra aquí. Pagás por transferencia luego de reservar.</div><div className="info-mini"><Info size={18}/><p><strong>La confirmación del pago no es automática.</strong> El Club verifica las transferencias manualmente y puede demorar. Mientras tu reserva esté vigente, nadie más podrá comprar los números que elegiste.</p></div>
          </div>
          {!isSale&&<PublicDrawSection raffle={raffle} prizes={prizes}/>}
          <div className="info-mini"><Clock3 size={18}/><p><strong>Tenés 24 horas para completar tu reserva.</strong><br/>Informá tu reserva por WhatsApp. Podés transferir después y enviar el comprobante en la misma conversación dentro de ese plazo. La transferencia debe acreditarse. Si no se cumplen ambas condiciones, la administración cancelará la reserva y liberará los números.</p></div>
          </>}
        </aside>
      </div>
      {mobileSelectionVisible&&<section className="mobile-selection-bar" aria-label="Tu selección">
        {selected.length>0&&<div className="mobile-selection-chips" aria-label={isSale?"Unidades seleccionadas":"Números seleccionados"}>
          {selected.map(n=><button key={n} type="button" disabled={busy} aria-label={`Quitar ${isSale?"unidad":"número"} ${padded(n,max)}`} onClick={()=>toggle(n)}>{padded(n,max)}<X size={13} aria-hidden="true"/></button>)}
        </div>}
        {conflicts.length>0&&<p className="mobile-selection-notice" role="status">Revisá tu selección: hay números que dejaron de estar disponibles.</p>}
        <div className="mobile-selection-main">
          <div className="mobile-selection-total" aria-live="polite" aria-atomic="true"><span>{selected.length?selectionLabel:isSale?"Todavía no elegiste productos":"Todavía no elegiste números"}</span><strong>{selectionTotal}</strong></div>
          <button type="button" className="primary-button" disabled={busy||(!selected.length&&!conflicts.length)} onClick={continueToCheckout}>{conflicts.length?"Revisar":"Continuar"}<ArrowRight size={17} aria-hidden="true"/></button>
        </div>
      </section>}
    </div>
  </>;
}
