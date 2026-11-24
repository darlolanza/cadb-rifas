import Link from "next/link";

export function BallMark({size=42}: {size?:number}) {
  return <img
    src="/cadb-bee.png"
    width={size}
    height={size}
    alt=""
    aria-hidden="true"
    style={{width:size,height:size,objectFit:"contain",flexShrink:0}}
  />;
}

export function Brand({inverse=false}: {inverse?:boolean}) {
  return <Link href="/" className={`brand ${inverse ? "brand-inverse" : ""}`} aria-label="Club de Amigos del Basket, inicio">
    <BallMark size={45}/><span className="brand-text"><strong>AMIGOS DEL<br/>BASKET</strong><small>CLUB · USHUAIA</small></span>
  </Link>;
}
