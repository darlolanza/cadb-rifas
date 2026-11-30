"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import { CircleHelp, X, ShieldCheck, ArrowRight } from "lucide-react";
import { Brand } from "@/components/brand";

/* Pilot: only the public landing document, never reservation or admin routes.
   Leaving the landing page uses full document navigation to unload Clarity. */
function LandingAnalytics(){
  const path=usePathname();
  const [choice,setChoice]=useState<string|null>(null);
  const [eligible,setEligible]=useState(false);
  useEffect(()=>{
    if(window.location.pathname!=="/" || window.location.search) return;
    setEligible(true);
    try{setChoice(localStorage.getItem("cadb-analytics-v1") || "unset");}catch{setChoice("unset");}
    const leave=(event:MouseEvent)=>{
      const target=event.target;
      const link=target instanceof Element ? target.closest("a[href]") : null;
      if(!(link instanceof HTMLAnchorElement) || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (link.target && link.target!=="_self") || link.hasAttribute("download")) return;
      const url=new URL(link.href,location.href);
      if(url.origin===location.origin && (url.pathname!=="/" || url.search)){
        event.preventDefault();event.stopPropagation();location.assign(url.href);
      }
    };
    document.addEventListener("click",leave,true);
    return ()=>document.removeEventListener("click",leave,true);
  },[]);
  useEffect(()=>{
    if(!eligible || path!=="/" || choice!=="yes" || window.location.search || document.getElementById("cadb-clarity")) return;
    type ClarityFn=((...args:unknown[])=>void)&{q?:unknown[][]};
    const w=window as Window & {clarity?:ClarityFn};
    const clarity:ClarityFn=(...args)=>{(clarity.q ||= []).push(args);};
    w.clarity=w.clarity || clarity;
    w.clarity("consentv2",{ad_Storage:"denied",analytics_Storage:"granted"});
    const script=document.createElement("script");
    script.id="cadb-clarity";script.async=true;script.src="https://www.clarity.ms/tag/zixvjnh44g";
    document.head.appendChild(script);
  },[eligible,path,choice]);
  function choose(value:string){
    try{localStorage.setItem("cadb-analytics-v1",value);}catch{}
    if(choice==="yes" && value!=="yes"){
      const w=window as Window & {clarity?:(...args:unknown[])=>void};
      w.clarity?.("consentv2",{ad_Storage:"denied",analytics_Storage:"denied"});
      location.reload();return;
    }
    setChoice(value);
  }
  if(!eligible || path!=="/" || choice===null)return null;
  return <section aria-label="Preferencias de analítica" style={{background:"#f7f6f2",borderBottom:"1px solid #e7e7e4"}}><div className="container" style={{paddingBlock:12}}>
    {choice==="unset"?<div style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"center",fontSize:13}}>
      <p style={{flex:"1 1 260px",margin:0}}>Si sos mayor de 18 años, podés permitir el uso de Microsoft Clarity para analizar cómo se utiliza esta página y mejorarla. Es opcional. <a href="https://privacy.microsoft.com/es-es/privacystatement" target="_blank" rel="noopener noreferrer" style={{textDecoration:"underline"}}>Privacidad de Microsoft</a>.</p>
      <button className="outline-button" onClick={()=>choose("no")}>No aceptar</button>
      <button className="primary-button" onClick={()=>choose("yes")}>Aceptar analítica</button>
    </div>:<button className="outline-button" onClick={()=>choose("unset")}>Preferencias de analítica</button>}
  </div></section>;
}


function HowToUse(){
  const dialog=useRef<HTMLDialogElement>(null);
  const [sale,setSale]=useState(false);
  const steps=[
    ["Elegí una campaña",sale?"Abrí la venta solidaria que te interesa y revisá el producto y las condiciones de retiro.":"Abrí el bono que te interesa y revisá el premio, el precio y las condiciones del sorteo."],
    [sale?"Elegí tus unidades":"Elegí tus números",sale?"Seleccioná un número disponible por cada unidad o promo que quieras comprar.":"Tocá los números disponibles que quieras reservar. Revisá tu selección y el importe total."],
    ["Completá tus datos","Ingresá los datos solicitados y confirmá la reserva. Revisá que tu correo y teléfono sean correctos."],
    ["Realizá la transferencia","Usá los datos bancarios y el importe que aparecen en tu reserva. Seguí las instrucciones de esa pantalla para informar el pago."],
    ["Esperá la confirmación",sale?"El Club verifica las transferencias manualmente, por lo que la confirmación puede demorar. Mientras tu reserva esté vigente, nadie más podrá comprar tus números de pedido. Una vez confirmado el pago, seguí las instrucciones de retiro.":"El Club verifica las transferencias manualmente, por lo que la confirmación puede demorar. Mientras tu reserva esté vigente, nadie más podrá comprar los números que elegiste. Una vez confirmado el pago, tus números quedan vendidos. Consultá los resultados cuando se realice el sorteo."]
  ];
  return <>
    <button type="button" className="cadb-help-trigger" aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}><CircleHelp size={18} aria-hidden="true"/> Cómo usar</button>
    <dialog ref={dialog} className="cadb-help-dialog" aria-labelledby="cadb-help-title" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
      <div className="cadb-help-inner">
        <div className="cadb-help-head"><span className="eyebrow"><CircleHelp size={17}/> GUÍA DE PARTICIPACIÓN</span><button type="button" className="cadb-help-close" aria-label="Cerrar guía" onClick={()=>dialog.current?.close()} autoFocus><X size={22}/></button></div>
        <h2 id="cadb-help-title">¿Cómo funciona?</h2><p>Elegí qué querés hacer y seguí estos pasos.</p>
        <div className="cadb-help-tabs" role="group" aria-label="Tipo de participación"><button type="button" aria-pressed={!sale} onClick={()=>setSale(false)}>Participar de un bono</button><button type="button" aria-pressed={sale} onClick={()=>setSale(true)}>Comprar un producto</button></div>
        <ol className="cadb-help-steps">{steps.map(([title,description],i)=><li key={i}><span aria-hidden="true">{String(i+1).padStart(2,"0")}</span><div><strong>{title}</strong><p>{description}</p></div></li>)}</ol>
        <div className="cadb-help-note"><ShieldCheck size={19} aria-hidden="true"/><span>La reserva no equivale a un pago confirmado. Conservá tu comprobante y el enlace de tu reserva.</span></div>
        <button type="button" className="primary-button wide" onClick={()=>dialog.current?.close()}>Entendido <ArrowRight size={18}/></button>
      </div>
    </dialog>
  </>;
}

export function SiteChrome({children}:{children:React.ReactNode}){
  const path=usePathname(); const admin=path.startsWith("/admin");
  if(admin)return <>{children}</>;
  return <><header className="main-header"><div className="container header-wrap"><div className="cadb-header-brand"><Brand/><HowToUse/></div><nav className="main-nav"><a href="/#rifas">Bonos activos</a><a href="/#club">El Club</a><Link href="/admin" className="header-admin">Administrar <span>↗</span></Link></nav></div></header>{children}<LandingAnalytics/><style>{`
.cadb-header-brand{display:flex;align-items:center;gap:22px;min-width:0}
.cadb-help-trigger{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:10px 14px;border:1px solid var(--gold);border-radius:5px;background:var(--gold);color:var(--black);font-size:13px;font-weight:800;white-space:nowrap}
.cadb-help-trigger:hover{background:var(--gold-bright)}
.cadb-help-dialog{width:min(560px,calc(100% - 28px));max-height:calc(100dvh - 32px);padding:0;border:1px solid var(--line);border-radius:12px;color:var(--ink);background:white;box-shadow:0 24px 90px #0004;overflow:auto}
.cadb-help-dialog::backdrop{background:#171717a8}
.cadb-help-inner{padding:28px}
.cadb-help-head{display:flex;align-items:center;justify-content:space-between;gap:12px;color:#8a650d}
.cadb-help-close{display:grid;place-items:center;border:0;background:#f7f6f2;border-radius:50%;width:44px;height:44px;color:#191919}
.cadb-help-inner h2{font-size:34px;margin:12px 0 6px}
.cadb-help-inner>p{font-size:14px;color:#666;line-height:1.5}
.cadb-help-tabs{display:grid;grid-template-columns:1fr 1fr;gap:5px;padding:5px;background:#f0efec;border-radius:7px}
.cadb-help-tabs button{border:1px solid transparent;background:transparent;color:#555;min-height:44px;border-radius:5px;font-size:12px;font-weight:750;padding:8px}
.cadb-help-tabs button[aria-pressed=true]{background:white;color:#191919;border-color:#d5a52a}
.cadb-help-steps{list-style:none;padding:0;margin:18px 0}
.cadb-help-steps li{display:flex;gap:14px;padding:13px 0;border-bottom:1px solid var(--line)}
.cadb-help-steps li>span{font-weight:800;font-size:15px;color:#8a650d;font-variant-numeric:tabular-nums}
.cadb-help-steps strong{font-size:15px}
.cadb-help-steps p{font-size:13px;line-height:1.55;color:#626262;margin:5px 0 0}
.cadb-help-note{display:flex;gap:10px;align-items:flex-start;background:#f7f6f2;padding:12px;border-radius:5px;font-size:12px;line-height:1.5;margin-bottom:18px}
.cadb-help-note svg{flex-shrink:0;color:#8a650d}
@media(max-width:700px){.cadb-header-brand{gap:9px}.cadb-help-trigger{padding:8px 9px;font-size:12px}.cadb-help-trigger svg{width:16px}.cadb-help-inner{padding:20px}.cadb-help-inner h2{font-size:29px}}
@media(max-width:390px){.cadb-header-brand .brand img{width:32px!important;height:32px!important}.cadb-header-brand .brand{gap:5px}.cadb-header-brand .brand-text strong{font-size:11px}.cadb-header-brand .brand-text small{font-size:7px}.cadb-header-brand{gap:7px}.cadb-help-trigger{padding-inline:7px}.header-admin span{margin-left:3px}.header-wrap{gap:5px}}
`}</style>
    <footer className="site-footer"><div className="container footer-grid"><div><Brand inverse/><p>Jugamos en equipo. Crecemos juntos.<br/>Ushuaia, Tierra del Fuego.</p></div><div><span>ACCESOS</span><a href="/#rifas">Bonos</a><Link href="/admin">Panel privado</Link></div><div><span>INFORMACIÓN</span><p>La organización y las condiciones de cada sorteo son responsabilidad del Club y se informan en la página de cada bono.</p></div></div><div className="container footer-bottom"><span>© {new Date().getFullYear()} Club de Amigos del Basket</span><span>Hecho para sumar. <a href="https://dariolanza.ar" target="_blank" rel="noopener noreferrer" style={{fontWeight:800,marginLeft:8,color:"inherit",textDecoration:"underline",textUnderlineOffset:3}}>DGDL</a></span></div></footer>
  </>;
}
