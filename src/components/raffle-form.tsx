"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ImagePlus, Info, Save } from "lucide-react";
import type { Raffle } from "@/lib/types";

// Encode on the administrator's device; no native image libraries on Workers.
async function optimizeCover(file:File):Promise<File>{
  if(!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size<1 || file.size>20*1024*1024)throw new Error("Elegí una imagen JPG, PNG o WebP de hasta 20 MB.");
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();
    img.src=url;
    await img.decode();
    if(!img.naturalWidth || !img.naturalHeight || img.naturalWidth*img.naturalHeight>40_000_000)throw new Error("La imagen es demasiado grande. Reducí su resolución.");
    const canvas=document.createElement("canvas");
    const ctx=canvas.getContext("2d");
    if(!ctx)throw new Error("No se pudo preparar la imagen.");
    const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
    let width=Math.max(1,Math.round(img.naturalWidth*scale)),height=Math.max(1,Math.round(img.naturalHeight*scale));
    for(let attempt=0;attempt<4;attempt++){
      canvas.width=width;canvas.height=height;
      ctx.drawImage(img,0,0,width,height);
      for(const quality of [0.86,0.78,0.68]){
        const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",quality));
        if(!blob || blob.type!=="image/webp")throw new Error("Este navegador no permite optimizar a WebP. Probá con Chrome, Safari o Firefox actualizado.");
        if(blob.size<=250*1024)return new File([blob],"portada.webp",{type:"image/webp"});
      }
      width=Math.max(1,Math.round(width*0.8));height=Math.max(1,Math.round(height*0.8));
    }
    throw new Error("No se pudo reducir la imagen a 250 KB. Probá con una foto más simple.");
  }finally{URL.revokeObjectURL(url);}
}

export function RaffleForm({isDemo,raffle}:{isDemo:boolean;raffle?:Raffle}) {
  const router=useRouter();const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [image,setImage]=useState(raffle?.image_url || "");
  const [isTest,setIsTest]=useState(!!raffle?.is_test);
  const [mode,setMode]=useState<"draw"|"sale">(raffle?.mode||"draw");const [pickupDetails,setPickupDetails]=useState(raffle?.pickup_details||"");
  const [title,setTitle]=useState(raffle?.title || "");const [slug,setSlug]=useState(raffle?.slug || "");const [summary,setSummary]=useState(raffle?.summary || "");const [description,setDescription]=useState(raffle?.description || "");const [prize,setPrize]=useState(raffle?.prize || "");const [price,setPrice]=useState(raffle?String(raffle.price_cents/100):"");const [count,setCount]=useState(raffle?String(raffle.ticket_count):"300");const [draw,setDraw]=useState(raffle?.draw_at ? (()=>{const d=new Date(raffle.draw_at);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);})() : "");const [permit,setPermit]=useState(raffle?.permit_ref || "");const [digitalApproval,setDigitalApproval]=useState(raffle?.digital_draw_approval_ref || "");const [terms,setTerms]=useState(raffle?.terms || "");
  useEffect(()=>{if(raffle)setPrize(raffle.prize);},[raffle?.prize]);
  const makeSlug=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80);
  async function upload(file:File) {if(isDemo)return setError("La carga está desactivada en la demo");
    setBusy(true);setError("");
    try {const optimized=await optimizeCover(file);const data=new FormData();data.set("file",optimized);const response=await fetch("/api/admin/portadas",{method:"POST",body:data});const json=await response.json();if(!response.ok)throw new Error(json.error);setImage(json.url);}catch(e){setError(e instanceof Error?e.message:"Error");}finally{setBusy(false);}
  }
  async function submit(event:React.FormEvent){event.preventDefault();if(isDemo)return;setBusy(true);setError("");
    const body={title,slug,summary,description,prize,mode,is_test:isTest,pickup_details:mode==="sale"?pickupDetails:"",price_pesos:Number(price),ticket_count:Number(count),draw_at:mode==="draw"&&draw?new Date(draw).toISOString():null,image_url:image,permit_ref:mode==="draw"?permit:"",digital_draw_approval_ref:mode==="draw"?digitalApproval:"",terms};
    try {const response=await fetch(raffle?`/api/admin/rifas/${raffle.id}`:"/api/admin/rifas",{method:raffle?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const json=await response.json();if(!response.ok)throw new Error(json.error);router.push("/admin/rifas");router.refresh();}
    catch(e){setError(e instanceof Error?e.message:"Error");}finally{setBusy(false);}
  }
  return <form onSubmit={submit} className="raffle-form-grid"><section className="panel form-panel"><div className="panel-title"><div><span className="eyebrow muted">01 / INFORMACIÓN</span><h2>Datos del bono</h2></div></div>
    <div className="form-grid-two">
      <fieldset className="span-full campaign-mode-fieldset" disabled={!!raffle}>
        <legend>Modalidad de campaña</legend>
        <div className="campaign-mode-options">
          <label className={mode==="draw"?"selected":""}><input type="radio" name="campaign-mode" checked={mode==="draw"} onChange={()=>setMode("draw")}/><strong>Con sorteo</strong><small>Se venden números para participar por premios.</small></label>
          <label className={mode==="sale"?"selected":""}><input type="radio" name="campaign-mode" checked={mode==="sale"} onChange={()=>setMode("sale")}/><strong>Venta de productos</strong><small>Cada número identifica una unidad comprada, sin sorteo.</small></label>
        </div>
        {!!raffle&&<small>La modalidad queda fija al crear la campaña.</small>}
      </fieldset>
      <label className="span-full" style={{display:"flex",alignItems:"center",gap:10}}><input type="checkbox" checked={isTest} disabled={!!raffle} onChange={e=>setIsTest(e.target.checked)} style={{width:18,minHeight:18}}/> Modo de prueba (no integra el historial ni las estadísticas oficiales)</label>
      <label className="span-full">Nombre del bono<input required minLength={5} maxLength={130} value={title} onChange={e=>{setTitle(e.target.value);if(!raffle)setSlug(makeSlug(e.target.value));}} placeholder="Ej.: Gran bono del minibásquet"/></label>
      <label className="span-full">Enlace público <small>(slug)</small><div className="input-prefix"><span>/r/</span><input required value={slug} readOnly={!!raffle} pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={e=>setSlug(makeSlug(e.target.value))}/></div></label>
      <label className="span-full">Descripción corta<textarea required rows={2} minLength={10} maxLength={250} value={summary} onChange={e=>setSummary(e.target.value)} placeholder="Una línea que explique la causa"/></label>
      <label className="span-full">Historia y motivo de la recaudación<textarea required rows={6} minLength={15} maxLength={6000} value={description} onChange={e=>setDescription(e.target.value)}/></label>
      <label>{mode==="sale"?"Producto o promoción":"Premio principal"}<input required minLength={3} value={prize} readOnly={!!raffle&&mode==="draw"} onChange={e=>setPrize(e.target.value)} placeholder={mode==="sale"?"Ej.: Promo de 2 pizzas":"Ej.: Camiseta oficial"}/>{raffle&&mode==="draw"&&<small>Para modificar los premios y su orden, usá «Premios del bono» al final de esta página.</small>}</label>
      {mode==="draw"&&<label>Fecha del sorteo<input type="datetime-local" value={draw} onChange={e=>setDraw(e.target.value)}/></label>}
      {mode==="sale"&&<label className="span-full">Lugar, horario e instrucciones de retiro<textarea required minLength={10} maxLength={3000} rows={5} value={pickupDetails} onChange={e=>setPickupDetails(e.target.value)} placeholder={"Ej.: Retirá tus pizzas en la sede del Club, Av. ..., Ushuaia. Viernes de 19:00 a 22:00. Mostrá el número de pedido y tu nombre."}/><small>Este texto se muestra al comprador y se incorpora al mensaje de WhatsApp una vez confirmado el pago.</small></label>}
      <label>{mode==="sale"?"Precio por unidad (ARS)":"Precio por número (ARS)"}<input type="number" min="1" required value={price} onChange={e=>setPrice(e.target.value)}/></label>
      <label>{mode==="sale"?"Cantidad de unidades disponibles":"Cantidad de números"}<input type="number" min={mode==="sale"?1:10} max="5000" required disabled={!!raffle} value={count} onChange={e=>setCount(e.target.value)}/><small>{mode==="sale"?"Cada unidad tendrá un identificador único (001, 002, 003…).":"Primer bono sugerido: 300 números (001 al 300)."} La cantidad queda fija al crear la campaña.</small></label>
      {mode==="draw"&&<label className="span-full">Número de autorización / expediente del sorteo<input value={permit} maxLength={160} onChange={e=>setPermit(e.target.value)} placeholder="Referencia de autorización IPRA"/><small>Podés guardar un borrador sin este dato. Para iniciar la comercialización de un bono, debe contar con la autorización correspondiente del IPRA.</small></label>}
      {mode==="draw"&&<label className="span-full">Autorización para sorteo digital <small>(opcional para publicar)</small><input value={digitalApproval} maxLength={160} onChange={e=>setDigitalApproval(e.target.value)} placeholder="Referencia de aprobación para el sorteo digital, si ya la tenés"/><small>Podés publicar el bono sin completar este campo. Para ejecutar el sorteo digital, sí se requiere autorización expresa del IPRA y su referencia.</small></label>}
      <label className="span-full">{mode==="sale"?"Condiciones de venta y retiro":"Bases y condiciones"}<textarea rows={5} maxLength={6000} value={terms} onChange={e=>setTerms(e.target.value)} placeholder={mode==="sale"?"Producto incluido, retiro, cambios, plazos y contactos":"Fecha, metodología del sorteo, premio, entrega, contactos y condiciones"}/></label>
    </div></section>
    <aside><div className="panel form-panel"><div className="panel-title"><div><span className="eyebrow muted">02 / IMAGEN</span><h2>{mode==="sale"?"Foto del producto":"Foto del premio"}</h2></div></div>
      <div className="image-upload-box">{image?<img src={image} alt="Portada"/>:<ImagePlus size={36}/>}<label className="outline-button" style={{cursor:"pointer"}}>Subir imagen<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} hidden onChange={e=>e.target.files?.[0]&&upload(e.target.files[0])}/></label><small>JPG, PNG o WebP · hasta 20 MB. Se optimiza automáticamente a WebP (máx. 250 KB).</small></div>
      <label>O pegar URL pública<input type="url" value={image} onChange={e=>setImage(e.target.value)}/></label>
    </div><div className="panel form-panel note-card"><Info size={20}/><strong>Antes de publicar</strong><p>{mode==="sale"?"Revisá el producto, su precio, las unidades disponibles, los datos bancarios y las instrucciones de retiro. Cada número representa una unidad vendida. No hay sorteo.":"Revisá el permiso del IPRA, los datos bancarios y las bases. Para esta modalidad el IPRA debe aprobar expresamente un sorteo digital aleatorio. La pantalla de sorteo podrá ejecutarse una sola vez, exclusivamente entre números vendidos con pago confirmado y después del cierre."}</p></div>
    {error&&<div className="alert error">{error}</div>}
    <button className="primary-button wide form-save" disabled={busy||isDemo}>{busy?"Guardando...":raffle?"Guardar cambios":"Crear borrador"}<Save size={17}/></button>
    {isDemo&&<p className="hint">Modo demo: podés completar el formulario pero no guardar.</p>}
    </aside></form>;
}
