import { demoMode } from "@/lib/format";
export function DemoBanner() {
  if (!demoMode()) return null;
  return <div className="demo-banner">MODO DEMOSTRACIÓN <span>Los datos son de ejemplo. No se aceptan transferencias ni reservas reales.</span></div>;
}
