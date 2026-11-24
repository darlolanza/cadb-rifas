"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ChartNoAxesCombined, ExternalLink, LayoutDashboard, LogOut, Menu, Plus, Settings, Ticket, Trophy, Wallet, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { authClient } from "@/lib/auth-client";

const nav = [
  {href:"/admin",title:"Resumen general",icon:LayoutDashboard},
  {href:"/admin/analiticas",title:"Analíticas",icon:ChartNoAxesCombined},
  {href:"/admin/ventas",title:"Ventas y reservas",icon:Wallet},
  {href:"/admin/rifas",title:"Mis bonos",icon:Ticket},
  {href:"/admin/sorteos",title:"Sorteos y resultados",icon:Trophy},
  {href:"/admin/ajustes",title:"Configuración",icon:Settings},
];
export function AdminShell({children,title,description,action,isDemo=false}:{children:React.ReactNode;title:string;description?:string;action?:React.ReactNode;isDemo?:boolean}) {
  const pathname=usePathname(); const router=useRouter();const [open,setOpen]=useState(false);
  const signOut=async()=>{
    if(isDemo)return router.push("/");
    await authClient.signOut();router.push("/admin/login");router.refresh();
  };
  return <div className="admin-app"><div className={`admin-mobile-scrim ${open?"visible":""}`} onClick={()=>setOpen(false)}/>
    <aside className={`admin-sidebar ${open?"open":""}`}><div className="admin-brand"><Brand inverse/><button className="admin-close" onClick={()=>setOpen(false)}><X size={20}/></button></div>
      <div className="admin-workspace"><span className="workspace-avatar">CAB</span><div><strong>Club de Amigos del Basket</strong><small>Espacio de administración</small></div></div>
      <div className="side-label">ESPACIO DE TRABAJO</div><nav className="admin-nav">{nav.map(item=><Link onClick={()=>setOpen(false)} href={item.href} key={item.href} className={pathname===item.href || ((item.href==="/admin/rifas" || item.href==="/admin/sorteos") && pathname.startsWith(item.href+"/"))?"active":""}><item.icon size={18}/>{item.title}{item.href==="/admin/ventas"&&<span className="nav-dot"/>}</Link>)}</nav>
      <div className="sidebar-bottom"><Link href="/" target="_blank"><ExternalLink size={17}/> Ver sitio público</Link><button onClick={signOut}><LogOut size={17}/> {isDemo?"Salir de la demo":"Cerrar sesión"}</button></div>
    </aside>
    <div className="admin-content"><div className="admin-topbar"><button onClick={()=>setOpen(true)} className="hamburger" aria-label="Abrir menú"><Menu size={22}/></button><div className="topbar-left"><span className="topbar-dot"/> PANEL DE CONTROL <span className="topbar-divider">/</span> CLUB DE AMIGOS DEL BASKET</div><Link href="/admin/rifas/nueva" className="topbar-create"><Plus size={17}/> Nuevo bono</Link></div>
      <div className="admin-pad"><div className="admin-page-head"><div><div className="eyebrow gold-text">ÁREA PRIVADA · ADMINISTRACIÓN</div><h1>{title}</h1>{description&&<p>{description}</p>}</div>{action&&<div className="head-action">{action}</div>}</div>{children}</div>
    </div>
  </div>;
}
