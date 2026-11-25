"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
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

export function SiteChrome({children}:{children:React.ReactNode}){
  const path=usePathname(); const admin=path.startsWith("/admin");
  if(admin)return <>{children}</>;
  return <><header className="main-header"><div className="container header-wrap"><Brand/><nav className="main-nav"><a href="/#rifas">Bonos activos</a><a href="/#club">El Club</a><Link href="/admin" className="header-admin">Administrar <span>↗</span></Link></nav></div></header><LandingAnalytics/>{children}
    <footer className="site-footer"><div className="container footer-grid"><div><Brand inverse/><p>Jugamos en equipo. Crecemos juntos.<br/>Ushuaia, Tierra del Fuego.</p></div><div><span>ACCESOS</span><a href="/#rifas">Bonos</a><Link href="/admin">Panel privado</Link></div><div><span>INFORMACIÓN</span><p>La organización y las condiciones de cada sorteo son responsabilidad del Club y se informan en la página de cada bono.</p></div></div><div className="container footer-bottom"><span>© {new Date().getFullYear()} Club de Amigos del Basket</span><span>Hecho para sumar. <a href="https://dariolanza.ar" target="_blank" rel="noopener noreferrer" style={{fontWeight:800,marginLeft:8,color:"inherit",textDecoration:"underline",textUnderlineOffset:3}}>DGDL</a></span></div></footer>
  </>;
}
