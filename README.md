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

Las variables públicas `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_NEON_AUTH_URL` y `NEXT_PUBLIC_TURNSTILE_SITE_KEY` están configuradas para el build en `.env.production`.

Para operar rifas reales se requiere la autorización legal del sorteo ante IPRA. Deben probarse los circuitos y la seguridad en producción antes de abrir reservas. Sin credenciales privadas la app funciona únicamente en modo demo.

## Pruebas
```bash
npm install
npm test
npm run typecheck
npm run build:cloudflare
```

## Dominio de producción

- Web pública: https://cadb-rifas.ushapps.workers.dev
- Acceso al panel: https://cadb-rifas.ushapps.workers.dev/admin/login
- Neon Auth: origen **autorizado** para `https://cadb-rifas.ushapps.workers.dev`.

Las variables públicas `NEXT_PUBLIC_SITE_URL` y `NEXT_PUBLIC_NEON_AUTH_URL` se suministran también mediante `.env.production` al compilador de Next.js. Los valores de Neon Auth y del almacenamiento en `wrangler.jsonc` no son credenciales. **Nunca guardar en GitHub** `DATABASE_URL`, `NEON_AUTH_COOKIE_SECRET`, claves S3 ni `TURNSTILE_SECRET_KEY`.

La **Site Key pública** de Turnstile ya está versionada en `.env.production` y `wrangler.jsonc`. La **Secret Key** debe permanecer en Cloudflare Workers como `TURNSTILE_SECRET_KEY`. Antes de habilitar rifas reales, confirmar que el widget Turnstile autoriza `cadb-rifas.ushapps.workers.dev`, que todos los secretos están presentes en el Worker correcto, que existe un administrador autorizado y que las pruebas funcionales y los requisitos legales están completos.

## Primer ingreso del administrador

Neon Auth tiene el administrador autorizado; el registro público de usuarios está deshabilitado.

Cuando la versión actual esté publicada, abrir https://cadb-rifas.ushapps.workers.dev/admin/recuperar para solicitar un enlace al correo registrado. La persona autorizada establece su contraseña desde el enlace recibido y luego inicia sesión en /admin/login. No compartir el enlace ni la contraseña.

En producción es recomendable usar un proveedor SMTP propio para los correos de acceso; verificar la entrega antes de habilitar operaciones reales.

IMPORTANTE: Los secretos DATABASE_URL, NEON_AUTH_COOKIE_SECRET, NEON_STORAGE_ACCESS_KEY_ID, NEON_STORAGE_SECRET_ACCESS_KEY y TURNSTILE_SECRET_KEY deben estar presentes como Runtime Secrets del Worker, no solamente en Builds > Variables and Secrets. No subir sus valores al repositorio.


## Sorteos y resultados · primera rifa de 300 números

Las nuevas rifas se precargan con 300 números (001–300). El panel incluye **Sorteos y resultados** en `/admin/sorteos`. La información se conserva en `public.raffle_draws`, agregada con la migración `neon/migrations/20261123_raffle_draws.sql`.

Modalidad propuesta sujeta a autorización expresa en las bases por IPRA: Quiniela de la Ciudad (LOTBA), Nocturna. Se leen en orden las posiciones 1 a 20 del extracto oficial (cuatro dígitos cada una); se descartan las que terminen en 900–999. La primera terminación de tres cifras 000–899 se asigna a un billete con (últimas tres cifras % 300) + 1. Así cada billete tiene tres resultados equiprobables en el conjunto de 900 terminaciones aceptadas. Los resultados se cargan manualmente y el administrador los coteja con el extracto oficial, sin scraping ni selección aleatoria propia.

Se bloquea modificar la fuente una vez publicada la rifa, y solo se puede publicar resultado una vez cerrada, pasado el horario previsto y resueltas las reservas pendientes. Si el billete seleccionado no está vendido, **no se adjudica ni se reemplaza automáticamente**: se aplicará lo dispuesto por las bases autorizadas. Una vez verificado, se almacena el extracto, enlace oficial, ganador y auditoría, sin exponer compradores.

No se debe publicar ni vender la rifa sin permiso vigente de IPRA que admita expresamente esta modalidad y reglas.

**Control de cierre:** la API no permite reservar números después de la fecha y hora programadas del sorteo; tampoco permite reabrir rifas cuyo resultado ya fue verificado. La base aplica un bloqueo adicional a nuevas reservas posteriores al horario de sorteo.


## Sorteo digital exclusivo por rifa (reemplaza la integración LOTBA)
La opción «Sorteos y resultados» ahora abre una pantalla propia de sorteo con ruleta visual. Un toque/espacio inicia una **única** selección criptográfica en Neon de entre los tickets en estado `sold`. Otro toque/espacio detiene gradualmente los números animados y revela el ganador ya grabado. El botón de confirmar solo publica el registro; no selecciona un segundo ganador. Si el navegador se cierra, se puede retomar la animación del mismo resultado. El estado `confirmed` no se puede revertir. La clave primaria `raffle_id`, la rutina SQL serializada, los triggers y los registros de auditoría impiden repetir sorteos o alterar la lista de elegibles.

La página de la rifa permanece accesible al cerrarse, sin aceptar más reservas, y muestra el resultado solo después de la confirmación. Los participantes y la página pública no reciben nombres ni correos de compradores. El número ganador también está registrado de forma inmutable en Neon.

**Aprobación legal:** IPRA TDF describe extracción manual/quiniela como modalidades de rifas. Este sistema digital solo puede utilizarse si existe autorización expresa documentada para el mecanismo electrónico, identificada por `digital_draw_approval_ref` en la ficha de la rifa. El formulario no implica que IPRA la haya otorgado; el Club debe obtener y acreditar tal autorización.
