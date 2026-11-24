"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ExternalLink, Info, Save, ShieldCheck, Trophy } from "lucide-react";
import type { Raffle, RaffleDraw } from "@/lib/types";
import { dateAR, padded } from "@/lib/format";
import { DRAW_RULE_300_TEXT } from "@/lib/draw-rule.mjs";

export function DrawManager({raffle,draw,isDemo}:{raffle:Raffle;draw:RaffleDraw|null;isDemo:boolean}) {
  const router=useRouter();
  const [drawId,setDrawId]=useState(draw?.official_draw_id||"");
  const [resultUrl,setResultUrl]=useState(draw?.official_result_url||"");
  const [extract,setExtract]=useState(draw?.extract_numbers||"");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  const ready=draw?.status==="verified";
  const supported=raffle.ticket_count===300;

  async function submit(action:"configure"|"verify"){
    if(isDemo)return;
    setBusy(true);setError("");setMessage("");
    try{
      if(action==="verify"&&!window.confirm("¿Verificaste personalmente los 20 valores contra el extracto oficial? Este resultado quedará público y no podrá editarse desde el panel.")){
        setBusy(false);return;
      }
      const body=action==="configure"
        ? {action,official_draw_id:drawId.trim()}
        : {action,official_result_url:resultUrl.trim(),extract_numbers:extract.trim()};
      const r=await fetch("/api/admin/sorteos/"+raffle.id,{method:"PUT",
        headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      const data=await r.json();
      if(!r.ok)throw new Error(data.error||"No se pudo guardar el sorteo");
      if(action==="verify"&&!data.ticket_sold){
        setMessage("Resultado registrado. El número seleccionado no está vendido. No se adjudica el premio automáticamente; aplicá las bases aprobadas.");
      }else{
        setMessage(action==="configure"?"Sorteo oficial configurado.":"Resultado verificado y publicado.");
      }
      router.refresh();
    }catch(e){setError(e instanceof Error?e.message:"No se pudo guardar.");}
    finally{setBusy(false);}
  }

  return <div className="draw-admin-grid">
    <section className="panel form-panel">
      <div className="panel-title"><div><span className="eyebrow muted">01 / CONFIGURACIÓN</span><h2>Sorteo oficial</h2></div></div>
      <p className="draw-admin-intro">La app no realiza un sorteo propio: relaciona la emisión de la rifa con un extracto verificable de LOTBA.</p>
      <div className="draw-admin-facts">
        <div><small>Rifa</small><strong>{raffle.title}</strong></div>
        <div><small>Emisión</small><strong>{raffle.ticket_count} números (001 a {padded(raffle.ticket_count,raffle.ticket_count)})</strong></div>
        <div><small>Fecha prevista</small><strong>{dateAR(raffle.draw_at)}</strong></div>
        <div><small>Estado</small><strong>{raffle.status==="draft"?"Borrador":raffle.status==="published"?"Publicada":"Cerrada"}</strong></div>
        <div><small>Organismo</small><strong>Lotería de la Ciudad (LOTBA)</strong></div>
        <div><small>Modalidad</small><strong>Quiniela de la Ciudad · Nocturna</strong></div>
      </div>
      {!supported ? <p className="form-error">El método disponible está diseñado únicamente para 300 números. No se puede utilizar para una emisión distinta.</p> : <>
        <label>Número del sorteo oficial LOTBA
          <input placeholder="Ej.: 53206" inputMode="numeric" pattern="[0-9]*" maxLength={20} value={drawId}
            onChange={e=>setDrawId(e.target.value.replace(/[^0-9]/g,""))}
            disabled={raffle.status!=="draft"||ready||busy}/>
        </label>
        {raffle.status==="draft"&&!ready ? <>
          {!raffle.draw_at&&<p className="form-error">Antes de configurar el sorteo, guardá la fecha desde «Editar rifa».</p>}
          <button type="button" className="primary-button" disabled={busy||isDemo||!raffle.draw_at||!drawId}
            onClick={()=>submit("configure")}>{busy?"Guardando...":"Guardar sorteo oficial"}<Save size={16}/></button>
        </>:<p className="draw-note"><ShieldCheck size={15}/> La fuente y el número de sorteo quedaron fijados para esta rifa.</p>}
        <div className="draw-rule-explainer"><strong>Regla de selección para 300 números</strong><p>{DRAW_RULE_300_TEXT}</p></div>
        <p className="draw-small-note"><Info size={15}/> Esta regla es una propuesta técnica. Debe figurar sin cambios en las bases autorizadas por el IPRA antes de habilitar reservas.</p>
      </>}
    </section>
    <aside className="panel form-panel">
      <div className="panel-title"><div><span className="eyebrow muted">02 / ACTA Y RESULTADO</span><h2>Resultado oficial</h2></div><Trophy size={23}/></div>
      {ready?<div className="draw-verified">
        <span className="eyebrow muted">RESULTADO VERIFICADO</span>
        <strong className="draw-big-number">{padded(draw.winning_ticket!,raffle.ticket_count)}</strong>
        <p>Posición oficial {draw.picked_position}, número {draw.picked_lottery_number}.</p>
        <p>Verificado el {dateAR(draw.verified_at)}. Este registro está bloqueado para edición.</p>
        <a href={draw.official_result_url} target="_blank" rel="noopener noreferrer" className="outline-button">Ver extracto oficial <ExternalLink size={14}/></a>
      </div>:<>
        <p className="draw-admin-intro">Cargá las 20 posiciones del extracto, una por línea, después de realizarse el sorteo oficial.</p>
        <label>Enlace al extracto oficial de LOTBA
          <input type="url" placeholder="https://quiniela.loteriadelaciudad.gob.ar/extractoOficial.php?sorteo=..." value={resultUrl}
            onChange={e=>setResultUrl(e.target.value)} disabled={busy||raffle.status!=="closed"||isDemo}/>
        </label>
        <label>20 posiciones oficiales (cuatro cifras cada una)
          <textarea rows={11} placeholder={"5837\n9264\n0102\n… (hasta completar 20)"} value={extract}
            onChange={e=>setExtract(e.target.value)} disabled={busy||raffle.status!=="closed"||isDemo}/>
        </label>
        {raffle.status!=="closed"?<p className="draw-note">Primero cerrá la rifa desde «Mis rifas». El sistema no permite declarar resultados con reservas abiertas.</p>:!draw?.official_draw_id?<p className="form-error">No hay un número de sorteo oficial configurado.</p>:null}
        <button type="button" className="primary-button wide" onClick={()=>submit("verify")}
          disabled={busy||isDemo||raffle.status!=="closed"||!draw?.official_draw_id||!resultUrl||!extract}>
          {busy?"Verificando...":"Verificar y publicar resultado"}<ShieldCheck size={17}/>
        </button>
        <p className="draw-small-note">Verificá personalmente los valores contra el extracto. Si el número ganador no está vendido, el sistema no adjudica el premio de forma automática.</p>
      </>}
      {error&&<p role="alert" className="form-error">{error}</p>}
      {message&&<p role="status" className="draw-note">{message}</p>}
      <Link href={"/admin/rifas/"+raffle.id} className="outline-button draw-back">Editar datos de la rifa</Link>
    </aside>
  </div>;
}
