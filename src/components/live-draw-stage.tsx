"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {ArrowLeft,CheckCircle2,ChevronRight,CircleAlert,Fingerprint,LockKeyhole,Pause,Play,ShieldCheck,Trophy} from "lucide-react";
import {dateAR,padded} from "@/lib/format";
import type {Raffle,DrawStageSession,DrawStagePrize} from "@/lib/types";

type Phase="ready"|"idle"|"spinning"|"braking"|"revealed"|"complete";
type ActionResult={error?:string;status?:string;eligible_numbers?:number[];started_at?:string;
 winner_number?:number;ordinal?:number;completed?:boolean;confirmed_at?:string};
type Props={raffle:Raffle;initialSession:DrawStageSession|null;initialPrizes:DrawStagePrize[];
 soldCount:number;reservedCount:number;isDemo:boolean};
function animatedNumber(pool:number[]):number{
 if(pool.length===0)return 0;
 const random=new Uint32Array(1);window.crypto.getRandomValues(random);
 return pool[random[0]%pool.length];
}
function orderLabel(n:number):string{return n+"º PREMIO"}
export function LiveDrawStage({raffle,initialSession,initialPrizes,soldCount,reservedCount,isDemo}:Props){
 const router=useRouter();
 const isSimulation=raffle.is_test===true;
 const [authorizationConfirmed,setAuthorizationConfirmed]=useState(false);
 const [prizes,setPrizes]=useState<DrawStagePrize[]>(initialPrizes);
 const [session,setSession]=useState<DrawStageSession|null>(initialSession);
 const [pool,setPool]=useState<number[]>(initialSession?.eligible_numbers||[]);
 const [phase,setPhase]=useState<Phase>(()=>{
  if(!initialSession)return "ready";
  if(initialPrizes.every(p=>p.status==="confirmed"))return "complete";
  if(initialPrizes.find(p=>p.status!=="confirmed")?.status==="revealed")return "revealed";
  return "idle";
 });
 const [display,setDisplay]=useState<number|null>(()=>{
  const current=initialPrizes.find(p=>p.status!=="confirmed");
  if(current?.status==="revealed")return current.winner_number;
  return initialPrizes.every(p=>p.status==="confirmed")?initialPrizes.at(-1)?.winner_number||null:null;
 });
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(timer.current)clearTimeout(timer.current)}},[]);
 const active=prizes.find(prize=>prize.status!=="confirmed")||null;
 const current=active||prizes.at(-1)||null;
 const confirmed=prizes.filter(prize=>prize.status==="confirmed");
 const animationPool=pool.filter(n=>!confirmed.some(p=>p.winner_number===n));
 const complete=phase==="complete";
 const readyToStart=raffle.status==="closed"&&(isSimulation||(!!raffle.draw_at&&new Date(raffle.draw_at).getTime()<=Date.now()&&authorizationConfirmed))
  &&reservedCount===0&&soldCount>=prizes.length&&prizes.length>0;
 useEffect(()=>{
  if(phase!=="spinning"||animationPool.length===0)return;
  let on=true;
  const show=()=>{if(!on)return;setDisplay(animatedNumber(animationPool));timer.current=setTimeout(show,68)};
  show();return()=>{on=false;if(timer.current)clearTimeout(timer.current)};
 },[phase,animationPool.join(",")]);
 const call=useCallback(async(action:"start"|"reveal"|"confirm")=>{
  const response=await fetch("/api/admin/sorteos/"+raffle.id,{
   method:"PUT",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({action,authorization_confirmed:!isSimulation&&authorizationConfirmed}),cache:"no-store"});
  const payload=await response.json() as ActionResult;
  if(!response.ok)throw new Error(payload.error||"Error de operación");
  return payload;
 },[raffle.id,isSimulation,authorizationConfirmed]);
 const start=useCallback(async()=>{
  if(busy||isDemo||phase!=="ready"||!readyToStart)return;
  if(!window.confirm((isSimulation?"SIMULACIÓN SIN VALIDEZ OFICIAL. ":"SORTEO REAL. ")+"Se guardarán los resultados de los "+prizes.length+" premios sin repetir números. Esta selección es irreversible y no se podrá repetir en este bono. ¿Continuar?"))return;
  setBusy(true);setError("");
  try{
   const d=await call("start");if(!mounted.current)return;
   setSession({status:"started",eligible_numbers:d.eligible_numbers||[],started_at:d.started_at||new Date().toISOString(),confirmed_at:null});
   setPool(d.eligible_numbers||[]);setDisplay(null);setPhase("spinning");
  }catch(e){setError(e instanceof Error?e.message:"No se pudo iniciar");router.refresh()}
  finally{if(mounted.current)setBusy(false)}
 },[busy,isDemo,phase,readyToStart,prizes.length,call,router,isSimulation]);
 const spinNext=useCallback(()=>{
  if(phase!=="idle"||busy||!active)return;
  setDisplay(null);setError("");setPhase("spinning");
 },[phase,busy,active]);
 const stop=useCallback(async()=>{
  if(phase!=="spinning"||busy||!active)return;
  setBusy(true);setError("");setPhase("braking");
  try{
   const d=await call("reveal");
   if(d.ordinal!==active.ordinal||!Number.isInteger(d.winner_number)||!animationPool.includes(d.winner_number as number))
    throw new Error("La respuesta no coincide con el premio o los números habilitados.");
   for(const ms of [75,85,100,115,135,160,190,235,280,340,415,525,680]){
    await new Promise<void>(resolve=>setTimeout(resolve,ms));
    if(!mounted.current)return;
    setDisplay(animatedNumber(animationPool));
   }
   if(!mounted.current)return;
   setDisplay(d.winner_number!);
   setPrizes(prev=>prev.map(p=>p.ordinal===active.ordinal?{...p,status:"revealed",winner_number:d.winner_number!}:p));
   setPhase("revealed");
  }catch(e){setError(e instanceof Error?e.message:"Error al revelar");router.refresh();if(mounted.current)setPhase("idle")}
  finally{if(mounted.current)setBusy(false)}
 },[phase,busy,active,animationPool,call,router]);
 const confirm=useCallback(async()=>{
  if(phase!=="revealed"||busy||!active||active.winner_number===null)return;
  if(!window.confirm("¿Confirmar el "+orderLabel(active.ordinal)+" y publicar el número "+padded(active.winner_number,raffle.ticket_count)+"? No se podrá revertir."))return;
  setBusy(true);setError("");
  try{
   const d=await call("confirm");
   if(d.ordinal!==active.ordinal||d.winner_number!==active.winner_number)
    throw new Error("La confirmación no corresponde al premio actual.");
   if(!mounted.current)return;
   const nextPrizes=prizes.map(p=>p.ordinal===active.ordinal?{
    ...p,status:"confirmed" as const,confirmed_at:d.confirmed_at||new Date().toISOString()
   }:p);
   setPrizes(nextPrizes);
   const end=nextPrizes.every(p=>p.status==="confirmed");
   setPhase(end?"complete":"idle");
   if(end)setSession(prev=>prev?{...prev,status:"confirmed",confirmed_at:new Date().toISOString()}:prev);
   setDisplay(end?active.winner_number:null);
   router.refresh();
  }catch(e){setError(e instanceof Error?e.message:"No se pudo confirmar");router.refresh()}
  finally{if(mounted.current)setBusy(false)}
 },[phase,busy,active,prizes,raffle.ticket_count,call,router]);
 const action=useCallback(()=>{
  if(phase==="ready")void start();
  else if(phase==="idle")spinNext();
  else if(phase==="spinning")void stop();
 },[phase,start,spinNext,stop]);
 useEffect(()=>{
  const onKey=(ev:KeyboardEvent)=>{
   if(ev.repeat||ev.altKey||ev.ctrlKey||ev.metaKey||!["Space","Enter"].includes(ev.code))return;
   if(ev.target instanceof HTMLElement&&ev.target.closest("button,a,input,textarea,select,[contenteditable=true]"))return;
   if(["ready","idle","spinning"].includes(phase)){ev.preventDefault();action()}
  };
  window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey);
 },[phase,action]);
 const enabled=(!busy&&!isDemo&&phase==="ready"&&readyToStart)||(!busy&&["idle","spinning"].includes(phase));
 const machineLabel=phase==="ready"?(isSimulation?"SIMULAR SORTEO":"INICIAR SORTEO"):phase==="idle"?"INICIAR SIGUIENTE PREMIO":phase==="spinning"?"DETENER NÚMEROS":
  phase==="braking"?"DETENIENDO…":phase==="revealed"?"GANADOR REVELADO":"SORTEO FINALIZADO";
 const currentNumber=display===null?"---":padded(display,raffle.ticket_count);
 return <main className="live-draw-shell">
  <header className="live-draw-top">
   <Link href="/admin/sorteos" className="live-draw-exit"><ArrowLeft size={17}/> Volver a sorteos</Link>
   <div className="live-draw-brand">CLUB DE AMIGOS DEL BASKET <span>·</span> {isSimulation?"SIMULACIÓN":"SORTEO EN VIVO"}</div>
   <div className="live-draw-status"><span className={"live-dot "+(phase==="spinning"||phase==="braking"?"active":"")}/>
    {complete?"Finalizado":session?"Sesión única en curso":"Sin iniciar"}
   </div>
  </header>
  <div className="live-draw-layout">
   <section className="live-draw-main">
    <div className="live-draw-heading">
     <span className="live-kicker">{prizes.length} {prizes.length===1?"PREMIO":"PREMIOS"} · {raffle.ticket_count} NÚMEROS EMITIDOS</span>
     <h1>{raffle.title}</h1>
     {isSimulation&&<div className="draw-simulation-banner" role="note">SIMULACIÓN · SIN VALIDEZ OFICIAL · NO HAY ENTREGA DE PREMIOS</div>}
     <p>{session?pool.length:soldCount} números vendidos participan · {confirmed.length} de {prizes.length} premios confirmados.</p>
    </div>
    <div className="live-prize-identity" aria-live="polite">
     <div className="live-prize-ordinal">{current?orderLabel(current.ordinal):"SIN PREMIOS"}</div>
     <div className="live-prize-title">{current?.title||"Configurá los premios del bono"}</div>
     {current?.description&&<p>{current.description}</p>}
    </div>
    <button type="button" className={"live-machine "+phase+(enabled?" touchable":"")}
     onClick={action} disabled={!enabled} aria-label={enabled?machineLabel:"Pantalla de sorteo"}>
     <div className="live-machine-orbit one"/><div className="live-machine-orbit two"/>
     <div className="live-machine-caption">{machineLabel}</div>
     <div className={"live-machine-number "+(["spinning","braking"].includes(phase)?"rolling":"")}
      aria-live={phase==="revealed"||phase==="complete"?"polite":"off"}>{currentNumber}</div>
     <div className="live-machine-bottom">
      {phase==="ready"?"Tocá para realizar la selección única de todos los premios":
       phase==="idle"?"Tocá o presioná espacio para que giren los números vendidos":
       phase==="spinning"?"TOCÁ O PRESIONÁ ESPACIO PARA DETENER":
       phase==="braking"?"Los números están frenando lentamente…":
       phase==="revealed"?"Confirmá este premio en el panel derecho para continuar":
       "Todos los premios fueron confirmados. No se puede sortear nuevamente."}
     </div>
    </button>
    <div className="live-draw-controls">
     <div><Fingerprint size={18}/><span>Los ganadores quedan fijados una sola vez en Neon. Ningún número puede ganar dos premios.</span></div>
     {phase==="ready"&&<button type="button" className="primary-button" disabled={!enabled} onClick={action}>{isSimulation?"Simular sorteo":"Iniciar sorteo"} <Play size={16}/></button>}
     {phase==="idle"&&<button type="button" className="primary-button" disabled={!enabled} onClick={action}>Sortear {orderLabel(current?.ordinal||1)} <Play size={16}/></button>}
     {phase==="spinning"&&<button type="button" className="primary-button" disabled={!enabled} onClick={action}>Detener <Pause size={16}/></button>}
    </div>
    {error&&<p className="form-error live-draw-error" role="alert">{error}</p>}
   </section>
   <aside className="live-draw-aside">
    <div className="live-draw-sidehead">
     <span className="live-kicker">CONTROL DEL SORTEO</span><h2>Premios y resultados</h2>
     <p>{isSimulation?"Los resultados se publican como simulados en esta campaña de prueba.":"Los premios se revelan en orden y se publican individualmente después de confirmarlos."}</p>
    </div>
    <div className="live-draw-numbers">
     <div><small>Vendidos</small><strong>{session?pool.length:soldCount}</strong></div>
     <div><small>Reservados</small><strong>{reservedCount}</strong></div>
     <div><small>Premios</small><strong>{prizes.length}</strong></div>
    </div>
    <div className="live-draw-divider"/>
    <div className="live-prize-progress">
     {prizes.map(prize=><div className={"live-prize-row "+(prize.ordinal===current?.ordinal?"is-current":"")} key={prize.ordinal}>
      <span className="live-prize-row-index">{prize.ordinal}º</span>
      <div className="live-prize-row-info"><strong>{prize.title}</strong><small>{
       prize.status==="confirmed"?"Confirmado":prize.status==="revealed"?"Por confirmar":
       session?"Pendiente":"Sin sortear"
      }</small></div>
      <span className="live-prize-row-result">
       {prize.status==="confirmed"&&prize.winner_number!==null?<><CheckCircle2 size={13}/>{padded(prize.winner_number,raffle.ticket_count)}</>:
       prize.status==="revealed"&&prize.winner_number!==null?padded(prize.winner_number,raffle.ticket_count):"—"}
      </span>
     </div>)}
    </div>
    <div className="live-draw-divider"/>
    {phase==="revealed"&&active?.winner_number!==null&&active?<div className="live-draw-winner-panel">
     <span className="live-kicker">{orderLabel(active.ordinal)} · RESULTADO A CONFIRMAR</span>
     <strong>{padded(active.winner_number,raffle.ticket_count)}</strong>
     <p>El número ya estaba guardado antes de detenerse la animación. No se puede cambiar.</p>
    </div>:complete?<div className="live-draw-confirmed"><ShieldCheck size={20}/><div>
     <strong>Sorteo terminado y bloqueado</strong><p>Se confirmaron los {prizes.length} premios. Este bono no permite otra selección.</p>
    </div></div>:<div className="live-draw-pending"><Trophy size={24}/><strong>{session?"Sorteo en curso":"Listo para configurar"}</strong>
     <p>{session?"Los resultados siguientes permanecen ocultos hasta detener cada animación.":"Solo los números vendidos participan de la selección."}</p></div>}
    {phase==="revealed"&&<button type="button" className="primary-button wide live-confirm-prize"
     onClick={()=>void confirm()} disabled={busy}>Confirmar {orderLabel(current?.ordinal||1)} <CheckCircle2 size={17}/></button>}
    {phase==="ready"&&!isSimulation&&<label className="draw-authorization-check"><input type="checkbox" checked={authorizationConfirmed} onChange={e=>setAuthorizationConfirmed(e.target.checked)}/><span>Confirmo que el Club cuenta con autorización vigente del IPRA y autorización expresa para esta modalidad de sorteo digital. Esta declaración se registrará en la auditoría.</span></label>}
    {phase==="ready"&&!readyToStart&&<div className="live-draw-warning"><CircleAlert size={18}/><div>
     <strong>Aún no puede iniciarse</strong><p>{isSimulation?"Cerrá el bono, resolvé las reservas pendientes y asegurate de tener al menos un número vendido por premio.":"Cerrá el bono, esperá la fecha prevista, confirmá la autorización vigente, resolvé las reservas y asegurate de tener al menos un número vendido por premio."}</p>
     <Link href={"/admin/rifas/"+raffle.id}>Revisar bono y premios</Link>
    </div></div>}
    <div className="live-draw-divider"/>
    <dl className="live-draw-fields">
     <div><dt>Fecha prevista</dt><dd>{dateAR(raffle.draw_at)}</dd></div>
     <div><dt>Bono</dt><dd>{raffle.status==="closed"?"Cerrada":raffle.status==="draft"?"Borrador":"Publicada"}</dd></div>
     <div><dt>Modalidad</dt><dd>{isSimulation?"Simulación sin validez oficial":"Sorteo real"}</dd></div>
     {session&&<div><dt>Inicio de sesión</dt><dd>{new Date(session.started_at).toLocaleString("es-AR")}</dd></div>}
    </dl>
    <div className="live-draw-divider"/>
    <div className="live-draw-audit"><LockKeyhole size={16}/>
     <span>Un único sorteo por bono · Elección criptográfica sin reposición · Auditoría en Neon</span></div>
    <div className="live-draw-cta"><Link href={"/admin/rifas/"+raffle.id}>Editar bono</Link> <ChevronRight size={12}/>
     <Link href={"/r/"+raffle.slug} target="_blank">Ver página pública</Link></div>
   </aside>
  </div>
 </main>;
}
