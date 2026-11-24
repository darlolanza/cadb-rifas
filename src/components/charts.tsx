"use client";
import { money } from "@/lib/format";
export function SalesChart({days}: {days: Array<{key:string;label:string;value:number}>}) {
  const max=Math.max(...days.map(d=>d.value), 100);
  const scaleLabel=(cents:number) => {
    const pesos=cents/100;
    if(pesos>=1000000) return `${new Intl.NumberFormat("es-AR",{maximumFractionDigits:1}).format(pesos/1000000)} M`;
    if(pesos>=1000) return `${new Intl.NumberFormat("es-AR",{maximumFractionDigits:1}).format(pesos/1000)} mil`;
    return new Intl.NumberFormat("es-AR",{maximumFractionDigits:0}).format(pesos);
  };
  const points=days.map((d,i)=>`${40 + i*(780/(days.length-1))},${235 - 190*d.value/max}`).join(" ");
  const labels=[0,.25,.5,.75,1].map(t=>({y:235-190*t,value:max*t}));
  return <div className="chart-area"><svg viewBox="0 0 875 290" preserveAspectRatio="none" role="img" aria-label="Evolución diaria de ingresos confirmados">
    <defs><linearGradient id="sales-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#EAB83F" stopOpacity=".33"/><stop offset="100%" stopColor="#EAB83F" stopOpacity="0"/></linearGradient></defs>
    {labels.map((l,i)=><g key={i}><path d={`M40 ${l.y} H825`} stroke="#E9E5DB" strokeDasharray="4 6"/><text x="0" y={l.y+4} fill="#999" fontSize="11">{scaleLabel(l.value)}</text></g>)}
    <polygon points={`40,235 ${points} 825,235`} fill="url(#sales-fill)"/><polyline points={points} stroke="#D9A82D" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="none"/>
    {days.map((d,i)=> <g key={d.key}><circle cx={40+i*(780/(days.length-1))} cy={235-190*d.value/max} r="4" fill="#202020" stroke="#F5CF60" strokeWidth="2"/><text x={40+i*(780/(days.length-1))} y="272" textAnchor="middle" fill="#999" fontSize="12">{d.label}</text></g>)}
  </svg><p className="chart-caption">Importes efectivamente confirmados por día. No incluye reservas pendientes. Valores en pesos argentinos (ARS).</p></div>;
}
export function Segments({sold,reserved,available}:{sold:number;reserved:number;available:number}){
  const total=Math.max(1,sold+reserved+available);
  const values=[{label:"Vendidos",val:sold,className:"sold"},{label:"Reservados",val:reserved,className:"reserved"},{label:"Disponibles",val:available,className:"available"}];
  return <div className="segments"><div className="segment-bar">{values.map(x=><i key={x.label} className={x.className} style={{width:`${x.val/total*100}%`}}/>)}</div>{values.map(x=><div key={x.label} className="segment-row"><span><i className={`dot ${x.className}`}/>{x.label}</span><strong>{x.val} <small>{Math.round(x.val/total*100)}%</small></strong></div>)}</div>;
}
