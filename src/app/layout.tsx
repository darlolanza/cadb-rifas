import type { Metadata } from "next";
import { DemoBanner } from "@/components/demo-banner";
import { SiteChrome } from "@/components/site-chrome";
import "./globals.css";
export const metadata: Metadata = {
  title: { default: "Bonos | Club de Amigos del Basket", template: "%s | Club de Amigos del Basket" },
  description: "Participá de los bonos contribución del Club de Amigos del Basket. Elegí números, reservalos y colaborá con el deporte.",
  robots: { index: true, follow: true }
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="es-AR"><body><DemoBanner/><SiteChrome>{children}</SiteChrome></body></html>;
}
