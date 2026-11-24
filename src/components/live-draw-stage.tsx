"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, CircleAlert, Fingerprint, LockKeyhole, Pause, Play, ShieldCheck, Sparkles, Trophy } from "lucide-react";
import { dateAR, padded } from "@/lib/format";
import type { LiveDraw, Raffle } from "@/lib/types";

type Stage="ready"|"spinning"|"braking"|"revealed"|"resumable"|"confirmed";
type ViewDraw=LiveDraw|null;
type ActionResult={error?:string;status?:string;eligible_numbers?:number[];winner_number?:number;started_at?:string;confirmed_at?:string};
type Props={raffle:Raffle;draw:ViewDraw;isDemo:boolean;soldCount:number;reservedCount:number};
function randomTicket(numbers:number[]):number{
  if(!numbers.length)return 0;
  const random=new Uint32Array(1);
  window.crypto.getRandomValues(random);
  return numbers[random[0]%numbers.length];
}
export function LiveDrawStage({raffle,draw,isDemo,soldCount,reservedCount}:Props){
  const router=useRouter();
  const initialStatus:Stage=draw?.status==="confirmed"?"confirmed":draw?"resumable":"ready";
  const [phase,setPhase]=useState<Stage>(initialStatus);
  const [candidates,setCandidates]=useState<number[]>(draw?.eligible_numbers||[]);
  const [display,setDisplay]=useState<number>(draw?.status==="confirmed" ? (draw.winner_number||0) :0);
  const [result,setResult]=useState<number|null>(draw?.status==="confirmed"?draw.winner_number:null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [confirmedAt,setConfirmedAt]=useState<string|null>(draw?.confirmed_at||null);
  const [startedAt,setStartedAt]=useState<string|null>(draw?.started_at||null);
  const clock=useRef<number|null>(null);
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;if(clock.current!==null)window.clearTimeout(clock.current);};},[]);
  useEffect(()=>{
    if(phase!=="spinning"||!candidates.length)return;
    let active=true;
    function cycle(){
      if(!active)return;
      setDisplay(randomTicket(candidates));
      clock.current=window.setTimeout(cycle,65);
    }
    cycle();
    return()=>{active=false;if(clock.current!==null)window.clearTimeout(clock.current);};
  },[phase,candidates]);
  const call=useCallback(async(action:"start"|"reveal"|"confirm"):Promise<ActionResult>=>{
    const res=await fetch("/api/admin/sorteos/"+raffle.id,{
      method:"PUT",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({action}),cache:"no-store"
    });
    const data=await res.json() as ActionResult;
    if(!res.ok)throw new Error(data.error||"No se pudo completar la operación");
    return data;
  },[raffle.id]);
  const start=useCallback(async()=>{
    if(busy||isDemo||phase!=="ready")return;
    setBusy(true);setError("");
    const accepted=window.confirm("ATENCIÓN: al confirmar, Neon elegirá y guardará el único resultado de esta rifa. No se podrá reiniciar, cancelar ni volver a sortear. ¿Iniciar ahora?");
    if(!accepted){setBusy(false);return;}
    try{
      const response=await call("start");
      if(!alive.current)return;
      setCandidates(response.eligible_numbers||[]);
      setStartedAt(response.started_at||null);
      setResult(null);
      setPhase("spinning");
    }catch(e){setError(e instanceof Error?e.message:"No se pudo iniciar");}
    finally{if(alive.current)setBusy(false);}
  },[busy,isDemo,phase,call]);
  const resume=useCallback(()=>{
    if(phase!=="resumable")return;
    setError("");
    setPhase("spinning");
  },[phase]);
  const stop=useCallback(async()=>{
    if(phase!=="spinning"||busy)return;
    setBusy(true);setError("");setPhase("braking");
    try{
      const data=await call("reveal");
      const winner=data.winner_number;
      if(!Number.isInteger(winner)||!candidates.includes(winner as number))
        throw new Error("El resultado almacenado no coincide con los números participantes.");
      const delays=[80,90,105,120,140,160,190,225,265,320,390,480,600,750];
      for(const delay of delays){
        await new Promise<void>(resolve=>window.setTimeout(resolve,delay));
        if(!alive.current)return;
        setDisplay(randomTicket(candidates));
      }
      if(!alive.current)return;
      setResult(winner!);setDisplay(winner!);setPhase("revealed");
    }catch(e){
      setError(e instanceof Error?e.message:"No se pudo revelar");
      if(alive.current)setPhase("resumable");
    }finally{if(alive.current)setBusy(false);}
  },[phase,busy,call,candidates]);
  const confirm=useCallback(async()=>{
    if(phase!=="revealed"||busy||result===null)return;
    if(!window.confirm("¿Publicar definitivamente el número "+padded(result,raffle.ticket_count)+" en la página de la rifa? Esta acción no se puede deshacer."))return;
    setBusy(true);setError("");
    try{
      const data=await call("confirm");
      if(!alive.current)return;
      setConfirmedAt(data.confirmed_at||new Date().toISOString());
      setPhase("confirmed");
      router.refresh();
    }catch(e){setError(e instanceof Error?e.message:"No se pudo confirmar");}
    finally{if(alive.current)setBusy(false);}
  },[phase,busy,result,raffle.ticket_count,router,call]);
  const trigger=useCallback(()=>{
    if(phase==="ready")void start();
    else if(phase==="resumable")resume();
    else if(phase==="spinning")void stop();
  },[phase,start,stop,resume]);
  useEffect(()=>{
    const onKey=(ev:KeyboardEvent)=>{
      if(ev.repeat||ev.altKey||ev.ctrlKey||ev.metaKey)return;
      if(ev.code!=="Space"&&ev.code!=="Enter")return;
      const target=ev.target;
      if(target instanceof HTMLElement&&target.closest("button,a,input,textarea,select,[contenteditable=true]"))return;
      if(phase==="ready"||phase==="resumable"||phase==="spinning"){ev.preventDefault();trigger();}
    };
    window.addEventListener("keydown",onKey);
    return()=>window.removeEventListener("keydown",onKey);
  },[phase,trigger]);
  const readyToStart=raffle.status==="closed"&&!!raffle.draw_at&&new Date(raffle.draw_at).getTime()<=Date.now()
    &&!!raffle.permit_ref?.trim()&&!!raffle.digital_draw_approval_ref?.trim()&&reservedCount===0&&soldCount>0;
  const currentNumbers=phase==="ready"?soldCount:candidates.length;
  const stageLabel=phase==="ready"?"INICIAR SORTEO":phase==="resumable"?"RETOMAR ANIMACIÓN":phase==="spinning"?"DETENER NÚMEROS":phase==="braking"?"DETENIENDO…":phase==="revealed"?"NÚMERO SELECCIONADO":"RESULTADO PUBLICADO";
  const isStageClickable=(phase==="ready"&&readyToStart&&!isDemo)||phase==="resumable"||phase==="spinning";
  return <main className="live-draw-shell">
    <header className="live-draw-top">
      <Link href="/admin/sorteos" className="live-draw-exit"><ArrowLeft size={17}/> Volver a sorteos</Link>
      <div className="live-draw-brand">CLUB DE AMIGOS DEL BASKET <span>·</span> SORTEO DIGITAL</div>
      <div className="live-draw-status"><span className={"live-dot "+(phase==="spinning"||phase==="braking"?"active":"")}/>
        {phase==="confirmed"?"Publicado":phase==="revealed"?"Pendiente de confirmación":phase==="ready"?"Sin iniciar":"Sorteo iniciado"}
      </div>
    </header>
    <div className="live-draw-layout">
      <section className="live-draw-main">
        <div className="live-draw-heading"><span className="live-kicker">SORTEO ÚNICO · {raffle.ticket_count} NÚMEROS EMITIDOS</span>
          <h1>{raffle.title}</h1>
          <p>{currentNumbers} números vendidos participantes. Los números reservados o sin vender no participan.</p>
        </div>
        <button type="button" className={"live-machine "+phase+(isStageClickable?" touchable":"")}
          aria-label={isStageClickable?stageLabel:"Visualizador del sorteo"}
          onClick={trigger} disabled={!isStageClickable||busy}>
          <div className="live-machine-orbit one"/><div className="live-machine-orbit two"/>
          <div className="live-machine-caption">{stageLabel}</div>
          <div className={"live-machine-number "+(phase==="spinning"||phase==="braking"?"rolling":"")} aria-live={phase==="revealed"||phase==="confirmed"?"polite":"off"}>
            {phase==="ready"?"---":padded(display,raffle.ticket_count)}
          </div>
          <div className="live-machine-bottom">
            {phase==="ready"?"Un toque o barra espaciadora para iniciar":phase==="resumable"?"El número ya está guardado. Retomá para revelarlo":phase==="spinning"?"TOCÁ O PRESIONÁ ESPACIO PARA DETENER":phase==="braking"?"Los números se están frenando…":phase==="revealed"?"El número quedó guardado; falta su publicación": "Este sorteo ya se realizó y no puede repetirse"}
          </div>
        </button>
        <div className="live-draw-controls">
          <div><Fingerprint size={18}/><span>Resultado definido en Neon al iniciar, sin posibilidad de volver a sortear.</span></div>
          {phase==="ready"&&<button type="button" className="primary-button" onClick={trigger} disabled={!readyToStart||isDemo||busy}>Iniciar <Play size={16}/></button>}
          {phase==="resumable"&&<button type="button" className="primary-button" onClick={trigger}>Retomar <Play size={16}/></button>}
          {phase==="spinning"&&<button type="button" className="primary-button" onClick={trigger}>Detener <Pause size={16}/></button>}
        </div>
        {error&&<div className="form-error" role="alert">{error}</div>}
      </section>
      <aside className="live-draw-aside">
        <div className="live-draw-sidehead"><span className="live-kicker">CONTROL DEL SORTEO</span><h2>Sorteo y resultados</h2><p>Esta es la ficha que certifica la selección y su posterior publicación.</p></div>
        <div className="live-draw-numbers">
          <div><small>Vendidos · habilitados</small><strong>{soldCount}</strong></div>
          <div><small>Reservados · excluidos</small><strong>{reservedCount}</strong></div>
          <div><small>Sin vender · excluidos</small><strong>{Math.max(0,raffle.ticket_count-soldCount-reservedCount)}</strong></div>
        </div>
        <div className="live-draw-divider"/>
        <dl className="live-draw-fields">
          <div><dt>Fecha prevista</dt><dd>{dateAR(raffle.draw_at)}</dd></div>
          <div><dt>Estado de la rifa</dt><dd>{raffle.status==="closed"?"Cerrada":raffle.status==="draft"?"Borrador":"Publicada"}</dd></div>
          <div><dt>Autorización de la rifa</dt><dd>{raffle.permit_ref||"Pendiente"}</dd></div>
          <div><dt>Permiso para modalidad digital</dt><dd>{raffle.digital_draw_approval_ref||"Pendiente de IPRA"}</dd></div>
          {startedAt&&<div><dt>Iniciado</dt><dd>{new Date(startedAt).toLocaleString("es-AR")}</dd></div>}
        </dl>
        {phase==="ready"&&!readyToStart&&<div className="live-draw-warning">
          <CircleAlert size={19}/><div><strong>Aún no puede iniciarse</strong>
            <p>Se requiere rifa cerrada, fecha alcanzada, permiso del IPRA para sorteo digital, cero reservas pendientes y al menos un número vendido.</p>
            <Link href={"/admin/rifas/"+raffle.id}>Revisar la rifa</Link>
          </div>
        </div>}
        <div className="live-draw-divider"/>
        {(phase==="revealed"||phase==="confirmed")&&result!==null?<div className="live-draw-winner-panel">
          <span className="live-kicker">{phase==="confirmed"?"RESULTADO CONFIRMADO":"RESULTADO A CONFIRMAR"}</span>
          <strong>{padded(result,raffle.ticket_count)}</strong>
          <p>{phase==="confirmed"?"Número publicado para los participantes.":"Número único ya elegido por el servidor. No puede cambiarse."}</p>
        </div>:<div className="live-draw-pending"><Trophy size={26}/><strong>Resultado pendiente</strong><p>{phase==="ready"?"Todavía no se inició el sorteo.":phase==="resumable"?"Hay un resultado guardado; retomá para revelarlo.":"La pantalla revelará el número al detenerse."}</p></div>}
        {phase==="revealed"&&<button className="primary-button wide" onClick={()=>void confirm()} disabled={busy}>Confirmar y publicar resultado <CheckCircle2 size={17}/></button>}
        {phase==="confirmed"&&<div className="live-draw-confirmed"><ShieldCheck size={19}/><div><strong>Publicado y bloqueado</strong><p>Confirmado {confirmedAt?new Date(confirmedAt).toLocaleString("es-AR"):""}. El sorteo no se puede repetir.</p></div></div>}
        {phase==="revealed"&&<p className="live-draw-footnote">Si cerrás esta pantalla sin confirmar, el número queda guardado. Al regresar podrás revelarlo y publicar exactamente el mismo.</p>}
        <div className="live-draw-divider"/>
        <div className="live-draw-audit"><LockKeyhole size={16}/><span>Selección criptográfica y auditoría en Neon · Un solo sorteo por rifa.</span></div>
        <div className="live-draw-cta"><Link href={"/admin/rifas/"+raffle.id}>Editar rifa</Link> · <Link href={"/r/"+raffle.slug} target="_blank">Ver página pública</Link></div>
      </aside>
    </div>
  </main>;
}
