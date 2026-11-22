# CADB Rifas · Club de Amigos del Basket

Plataforma Next.js 15 + Cloudflare Workers + **Neon PostgreSQL / Neon Auth / Neon Object Storage**. Código propio; no replica assets de Rifalo.

## Funcionalidades

Rifas de 10 a 5.000 números, precio por número, páginas públicas, reserva **atómica** sin expiración automática, CBU del Club congelado por reserva, comprobantes privados y verificación manual del ingreso bancario. Dashboard protegido con ventas, recaudación confirmada, analíticas y CSV. El comprobante **nunca** confirma por sí solo una venta.

## Estado

El proyecto PostgreSQL en Neon se creó en la rama production y se instalaron las tablas y funciones. El login usa Neon Auth; el administrador debe **ser dado de alta y autorizado** en la tabla `admin_users`. El despliegue real requiere los secretos de Neon y Turnstile en Cloudflare. Antes de publicar ventas debe validarse una reserva real y confirmar autorización ante IPRA.

## Cloudflare Workers

- Repositorio: https://github.com/darlolanza/cadb-rifas
- Build command: `npm run build:cloudflare`
- Deploy command: `npx wrangler deploy`
- Env: variables de `.env.example` en Workers / Builds. Los secretos son exclusivos del servidor.

Se utilizan `@neondatabase/serverless` para SQL, `@neondatabase/auth` para autenticación y AWS SDK S3 para Neon Object Storage. Para crear un administrador, usar Neon Auth y luego insertar su ID en `public.admin_users` después de verificar su identidad. No se habilita a usuarios registrados automáticamente.

## Seguridad

En producción, `DATABASE_URL` y `NEON_STORAGE_SECRET_ACCESS_KEY` jamás deben tener prefijo `NEXT_PUBLIC_`. El campo `permit_ref` y un CBU válido son obligatorios para publicar rifas. Activar Turnstile; confirmar acreditación bancaria manualmente. Comprobantes en bucket privado, lectura sólo con sesión administradora y URL firmada de 60 segundos.

## Pruebas

`npm install` / `npm test` / `npm run typecheck` / `npm run build:cloudflare`. Sin secretos el sitio funciona en modo demostración y **no acepta reservas reales**.

## Migración SQL

Ya ejecutada en el proyecto Neon `long-mode-51544907`, DB `neondb`. Archivo en `neon/migrations/20261122_initial.sql`; no volver a ejecutar sin revisar.
