import Link from "next/link";
export function BallMark({size=42}: {size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <circle cx="32" cy="32" r="28" fill="#E9B32B" stroke="#202020" strokeWidth="3"/>
    <path d="M5 32h54M32 4v56M10 16c21 6 21 26 7 41M54 16C33 22 33 42 47 57" stroke="#202020" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M15 10c2 17 23 33 42 31" stroke="#202020" strokeWidth="2.5"/>
  </svg>;
}
export function Brand({inverse=false}: {inverse?:boolean}) {
  return <Link href="/" className={`brand ${inverse ? "brand-inverse" : ""}`} aria-label="Club de Amigos del Basket, inicio">
    <BallMark size={45}/><span className="brand-text"><strong>AMIGOS DEL<br/>BASKET</strong><small>CLUB · USHUAIA</small></span>
  </Link>;
}
