export const money = (cents: number) => new Intl.NumberFormat("es-AR", {
  style: "currency", currency: "ARS", maximumFractionDigits: 0
}).format(cents / 100);
export const dateAR = (date: string | null) => date
  ? new Intl.DateTimeFormat("es-AR", { dateStyle: "long", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(date))
  : "A confirmar";
export const formatNumber = (value: number) => new Intl.NumberFormat("es-AR").format(value);
export const padded = (n: number, max: number) => String(n).padStart(Math.max(3, String(max).length), "0");
export const demoMode = () => !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || (typeof window === "undefined" && !process.env.SUPABASE_SERVICE_ROLE_KEY);
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
