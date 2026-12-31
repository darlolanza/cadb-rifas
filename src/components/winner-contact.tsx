"use client";
import {useState} from "react";
import {Copy,Link2,MessageCircle} from "lucide-react";
import {whatsappPhone} from "@/lib/whatsapp";
type Contact={id:string;buyer_name:string;buyer_phone:string};
export function WinnerContact({contact,number,raffle}:{contact:Contact;number:string;raffle:string}){
  const [link,setLink]=useState<{url:string;kind:string}|null>(null);
  const [busy,setBusy]=useState(false);
  const [feedback,setFeedback]=useState("");
  const [error,setError]=useState("");
  const phone=whatsappPhone(contact.buyer_phone);
  async function reveal(){
    if(busy||link)return;
    setBusy(true);setError("");setFeedback("");
    try{
      const res=await fetch("/api/admin/reservas/"+contact.id+"/enlace",{method:"POST",cache:"no-store"});
      const data=await res.json();
      if(!res.ok||typeof data.url!=="string")throw new Error(data.error||"No se pudo obtener el enlace.");
      setLink({url:data.url,kind:data.kind});
    }catch(e){setError(e instanceof Error?e.message:"No se pudo obtener el enlace.");}
    finally{setBusy(false)}
  }
  async function copy(){if(!link)return;try{await navigator.clipboard.writeText(link.url);setFeedback("Enlace copiado.");setError("");}catch{setError("No se pudo copiar. Seleccioná el enlace manualmente.");}}
  const message=link?"Hola, "+contact.buyer_name+". Tu número "+number+" resultó ganador del bono "+raffle+". Consultá tu reserva y los datos del premio en este enlace privado: "+link.url:"";
  return <div className="winner-contact">
    <div><b>{contact.buyer_name}</b><p>{contact.buyer_phone}</p></div>
    {!link?<button type="button" disabled={busy} className="outline-button" onClick={()=>void reveal()}><Link2 size={16}/>{busy?"Obteniendo…":"Obtener enlace privado"}</button>:<>
      <label>{link.kind==="original"?"Enlace original recuperado":"Enlace adicional (el original sigue vigente)"}<input readOnly value={link.url} onFocus={e=>e.target.select()} /></label>
      <div className="winner-actions"><button type="button" className="outline-button" onClick={()=>void copy()}><Copy size={16}/> Copiar enlace</button>
      {phone?<a className="primary-button" href={"https://wa.me/"+phone+"?text="+encodeURIComponent(message)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/> Reenviar por WhatsApp</a>:<span>Teléfono sin código válido de WhatsApp.</span>}</div>
    </>}
    {feedback&&<p role="status">{feedback}</p>}{error&&<p role="alert" className="form-error">{error}</p>}
  </div>;
}
