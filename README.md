# CADB Rifas — Club de Amigos del Basket

Plataforma Next.js + Cloudflare Workers + **Neon PostgreSQL, Neon Auth y Neon Object Storage**.

## Qué incluye
- Campañas con números disponibles, reservados y vendidos.
- Reserva atómica: los números permanecen en standby, sin vencimiento automático.
- Transferencia al CBU del Club; comprobante privado y confirmación manual por el administrador después de comprobar la acreditación bancaria.
- Dashboard privado: ventas, pendientes, recaudación confirmada, compradores y CSV.
- Creación de rifas en borrador y publicación solo después de configurar CBU y referencia de autorización.

## Preparación de Neon
- Proyecto Neon: `long-mode-51544907`, base `neondb` y rama `production`.
- SQL ya aplicado: `neon/migrations/20261122_initial.sql`.
- Neon Auth (Better Auth) habilitado.
- Buckets de Neon Storage: `comprobantes` (privado) y `portadas-rifas` (público).
- Dar de alta la identidad del administrador en Neon Auth y **autorizar su ID** en `public.admin_users`. Registrarse por sí solo no habilita el panel.

## Cloudflare
Compilación: `npm run build:cloudflare`. Despliegue: `npx wrangler deploy`. Copiar los nombres de variables desde `.env.example`.

En **Secrets** de Workers configurar `DATABASE_URL`, `NEON_AUTH_COOKIE_SECRET`, `NEON_STORAGE_ACCESS_KEY_ID`, `NEON_STORAGE_SECRET_ACCESS_KEY` y `TURNSTILE_SECRET_KEY`. No subir credenciales a GitHub ni exponerlas con `NEXT_PUBLIC_`.

Las variables públicas `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` deben definirse también durante el build.

Para operar rifas reales se requiere la autorización legal del sorteo ante IPRA. Deben probarse los circuitos y la seguridad en producción antes de abrir reservas. Sin credenciales privadas la app funciona únicamente en modo demo.

## Pruebas
```bash
npm install
npm test
npm run typecheck
npm run build:cloudflare
```
