# CADB Rifas · Club de Amigos del Basket

Sistema original de rifas (Next.js 15, React 19, PostgreSQL) para instalar íntegramente en **tu VPS**. Cloudflare Tunnel publica el servicio y proporciona HTTPS, WAF y protección DDoS; ni Neon, ni Supabase, ni Cloudflare Workers almacenan datos de las rifas.

**Guía de instalación:** [docs/vps.md](docs/vps.md).

Características: campañas, emisión de 10 a 5.000 números, reserva transaccional sin caducidad automática, pago por transferencia bancaria (verificación manual), comprobantes privados guardados en el VPS, panel privado de administración, dashboard, CSV y correo opcional por Resend.

- Base propia: `cadb_rifas` (PostgreSQL local) con migración `db/migrations/001_initial.sql`.
- Usuario administrador interno generado con `scripts/create-admin.mjs` y contraseña almacenada como hash scrypt, sin altas públicas.
- Sesión revocable en PostgreSQL y cookie HttpOnly/SameSite.
- Archivos de reservas en `DATA_DIR` (fuera de `public/`, accesibles solamente por usuario administrador).
- La app **rechaza reservas reales** si no está configurado Turnstile en producción.
- El flujo de cobro **no confirma** una transferencia por fotografía; requiere revisión del banco por un administrador.

## Desarrollo y pruebas

```bash
npm install
cp .env.example .env.local
npm test
npm run typecheck
npm run build
npm run dev
```

Sin credenciales o Turnstile, se muestra una demo con datos ficticios, sin aceptación de reservas. Para producción, seguir [docs/vps.md](docs/vps.md), configurar PostgreSQL, almacenamiento, administrador y el dominio real.

**Nota legal:** verificar permisos de rifa con el IPRA de Tierra del Fuego, las bases del sorteo y el tratamiento de datos personales antes de vender números.
