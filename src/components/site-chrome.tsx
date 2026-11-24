"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Brand } from "@/components/brand";
export function SiteChrome({children}:{children:React.ReactNode}){
  const path=usePathname(); const admin=path.startsWith("/admin");
  if(admin)return <>{children}</>;
  return <><header className="main-header"><div className="container header-wrap"><Brand/><nav className="main-nav"><Link href="/#rifas">Bonos activos</Link><Link href="/#club">El Club</Link><Link href="/admin" className="header-admin">Administrar <span>↗</span></Link></nav></div></header>{children}
    <footer className="site-footer"><div className="container footer-grid"><div><Brand inverse/><p>Jugamos en equipo. Crecemos juntos.<br/>Ushuaia, Tierra del Fuego.</p></div><div><span>ACCESOS</span><Link href="/#rifas">Bonos</Link><Link href="/admin">Panel privado</Link></div><div><span>INFORMACIÓN</span><p>La organización y las condiciones de cada sorteo son responsabilidad del Club y se informan en la página de cada bono.</p></div></div><div className="container footer-bottom"><span>© {new Date().getFullYear()} Club de Amigos del Basket</span><span>Hecho para sumar. <a href="https://dariolanza.ar" target="_blank" rel="noopener noreferrer" style={{fontWeight:800,marginLeft:8,color:"inherit",textDecoration:"underline",textUnderlineOffset:3}}>DGDL</a></span></div></footer>
  </>;
}
