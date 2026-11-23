# Cloudflare Workers — despliegue de CADB Rifas

Esta aplicación Next.js **NO es un sitio estático**. Sus rutas de servidor, autenticación y APIs requieren un **Cloudflare Worker** mediante el adaptador OpenNext.

## Configuración de Cloudflare (Workers & Pages → Worker → Settings → Builds)

- **Repositorio:** `darlolanza/cadb-rifas`
- **Rama de producción:** `main`
- **Directorio raíz:** `/` (raíz del repositorio)
- **Build command:** `npm run build:cloudflare`
- **Deploy command:** `npx wrangler deploy`
- **Framework:** Workers; no usar Cloudflare Pages estático ni seleccionar salida `.next`.

Si el panel ofrece selección de gestor de paquetes, elegí **npm**. El proyecto declara `npm@10.9.2`; cuando exista un `package-lock.json` versionado, Cloudflare debería respetarlo. Por ahora, el instalador automático puede usar Bun, pero evita la versión defectuosa fijada anteriormente (`zod@3.25.0`).

El comando `npm run build` solo crea `.next/` y **NO** genera el archivo `.open-next/worker.js` que Wrangler necesita.

## Variables y secretos de ejecución

Cuando se cree el proyecto Supabase, configurar en **Variables and Secrets** del Worker:

```
NEXT_PUBLIC_SITE_URL=https://cadb-rifas.ushapps.workers.dev
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
SUPABASE_SERVICE_ROLE_KEY=... # secreto, nunca commitear
NEXT_PUBLIC_TURNSTILE_SITE_KEY=...
TURNSTILE_SECRET_KEY=... # secreto
```

> Algunas variables `NEXT_PUBLIC_*` se integran durante `next build`: cargalas también como variables de compilación en Cloudflare y recompilá la aplicación cuando cambien. Evitá imprimir secretos en logs.

**Sin Supabase:** el sitio muestra una demo con datos ficticios, no procesa reservas ni ventas. Al conectar Supabase y habilitar las reservas, Turnstile es obligatorio en producción.

## Pruebas

```bash
npm install
npm test
npm run typecheck
npm run build:cloudflare
```

Estas configuraciones no sustituyen las pruebas de punta a punta, la autorización legal del sorteo ni la verificación de ingreso real del dinero al CBU del Club.


## Dominio vigente (23/11/2026)

La dirección pública actual es `https://cadb-rifas.ushapps.workers.dev`. Si cambiás de cuenta de Cloudflare, los secretos se configuran nuevamente en el Worker que corresponda a esa cuenta. En Neon Auth se debe autorizar exactamente ese origen. En Turnstile se debe añadir el hostname `cadb-rifas.ushapps.workers.dev`; si cambian las claves del widget, actualizar `NEXT_PUBLIC_TURNSTILE_SITE_KEY` tanto para la compilación como en la configuración del Worker y `TURNSTILE_SECRET_KEY` como secreto.
