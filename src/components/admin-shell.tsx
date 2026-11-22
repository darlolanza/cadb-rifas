"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ChartNoAxesCombined, ExternalLink, LayoutDashboard, LogOut, Menu, Plus, Settings, Ticket, Wallet, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { createBrowserClient } from "@supabase/ssr";
import { demoMode } from "@/lib/format";
const nav = [
  {href:"/admin",title:"Resumen general",icon:LayoutDashboard},
  {href:"/admin/analiticas",title:"Analíticas",icon:ChartNoAxesCombined},
  {href:"/admin/ventas",title:"Ventas y reservas",icon:Wallet},
  {href:"/admin/rifas",title:"Mis rifas",icon:Ticket},
  {href:"/admin/ajustes",title:"Configuración",icon:Settings},
];
export function AdminShell({children,title,description,action}:{children:React.ReactNode;title:string;description?:string;action?:React.ReactNode}) {
  const pathname=usePathname(); const router=useRouter();const [open,setOpen]=useState(false);
  const signOut=async()=>{
    if(demoMode())return router.push("/");
    const auth=createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    await auth.auth.signOut();router.push("/admin/login");router.refresh();
  };
  return <div className="admin-app"><div className={`admin-mobile-scrim ${open?"visible":""}`} onClick={()=>setOpen(false)}/>
    <aside className={`admin-sidebar ${open?"open":""}`}><div className="admin-brand"><Brand inverse/><button className="admin-close" onClick={()=>setOpen(false)}><X size={20}/></button></div>
      <div className="admin-workspace"><span className="workspace-avatar">CAB</span><div><strong>Club de Amigos del Basket</strong><small>Espacio de administración</small></div></div>
      <div className="side-label">ESPACIO DE TRABAJO</div><nav className="admin-nav">{nav.map(item=><Link onClick={()=>setOpen(false)} href={item.href} key={item.href} className={pathname===item.href || (item.href==="/admin/rifas" && pathname.startsWith("/admin/rifas/"))?"active":""}><item.icon size={18}/>{item.title}{item.href==="/admin/ventas"&&<span className="nav-dot"/>}</Link>)}</nav>
      <div className="sidebar-bottom"><Link href="/" target="_blank"><ExternalLink size={17}/> Ver sitio público</Link><button onClick={signOut}><LogOut size={17}/> {demoMode()?"Salir de la demo":"Cerrar sesión"}</button></div>
    </aside>
    <div className="admin-content"><div className="admin-topbar"><button onClick={()=>setOpen(true)} className="hamburger" aria-label="Abrir menú"><Menu size={22}/></button><div className="topbar-left"><span className="topbar-dot"/> PANEL DE CONTROL <span className="topbar-divider">/</span> CLUB DE AMIGOS DEL BASKET</div><Link href="/admin/rifas/nueva" className="topbar-create"><Plus size={17}/> Nueva rifa</Link></div>
      <div className="admin-pad"><div className="admin-page-head"><div><div className="eyebrow gold-text">ÁREA PRIVADA · ADMINISTRACIÓN</div><h1>{title}</h1>{description&&<p>{description}</p>}</div>{action&&<div className="head-action">{action}</div>}</div>{children}</div>
    </div>
  </div>;
}
