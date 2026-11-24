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


## Sorteo digital exclusivo por rifa · 300 números predeterminados
Las nuevas rifas se precargan con 300 números (001–300). La opción «Sorteos y resultados» abre una pantalla propia de sorteo con ruleta visual. Un toque/espacio inicia una **única** selección criptográfica en Neon de entre los tickets en estado `sold`. Otro toque/espacio detiene gradualmente los números animados y revela el ganador ya grabado. El botón de confirmar solo publica el registro; no selecciona un segundo ganador. Si el navegador se cierra, se puede retomar la animación del mismo resultado. El estado `confirmed` no se puede revertir. La clave primaria `raffle_id`, la rutina SQL serializada, los triggers y los registros de auditoría impiden repetir sorteos o alterar la lista de elegibles.

La página de la rifa permanece accesible al cerrarse, sin aceptar más reservas, y muestra el resultado solo después de la confirmación. Los participantes y la página pública no reciben nombres ni correos de compradores. El número ganador también está registrado de forma inmutable en Neon.

**Aprobación legal:** IPRA TDF describe extracción manual/quiniela como modalidades de rifas. Este sistema digital solo puede utilizarse si existe autorización expresa documentada para el mecanismo electrónico, identificada por `digital_draw_approval_ref` en la ficha de la rifa. El formulario no implica que IPRA la haya otorgado; el Club debe obtener y acreditar tal autorización.


## Premios consecutivos (n premios, selección única)

La ficha de cada rifa incluye un **editor de premios**: añadir, quitar, describir y ordenar hasta 50, siempre antes de publicar. El primer premio alimenta el campo de portada; los nombres, orden y cantidad quedan congelados al publicar. Neon creó `public.raffle_prizes` y las rutinas `save_cadb_raffle_prizes`, `start_cadb_multi_draw`, `reveal_cadb_multi_prize`, `confirm_cadb_multi_prize`.

Al iniciar el sorteo, una única transacción guarda un ganador diferente por premio exclusivamente entre los tickets vendidos. Para seleccionar sin sesgos se utiliza `gen_random_bytes` de PostgreSQL con muestreo por rechazo; después de cada elección se excluye ese número. No se permite iniciar si la cantidad de ventas confirmadas es menor a la de premios. El botón de iniciar no vuelve a estar disponible luego de crear la sesión.

El panel grande muestra **1.º premio, 2.º premio, 3.º premio...** y el nombre correspondiente. Cada toque inicia o detiene la animación visual del premio activo; solo después de revelar y confirmar en el panel lateral se habilita el siguiente. Si el usuario recarga, la sesión y los números quedan guardados y se retoma el mismo premio sin volver a elegir ganadores. En la página pública se muestran progresivamente *solo* los premios confirmados; la lista de números que todavía no se revelaron nunca sale en el HTML ni en la API pública.

**Autorización:** la modalidad de sorteo digital debe contar con la aprobación expresa del IPRA. El formulario guarda esa referencia, pero no constituye una validación legal automática. Mantener los sorteos reales deshabilitados hasta contar con el permiso y con resultados auditados.


## Correo automático después de confirmar el pago

La ruta `PATCH /api/admin/reservas/[id]` valida que el administrador haya verificado la transferencia y cargado una referencia bancaria. Tras completar `review_reservation` con estado `confirmed`, llama a `sendConfirmation(id)` en `src/lib/email.ts`. El correo contiene nombre de la persona, nombre de la rifa, importe acreditado, números vendidos y enlace público. **No se envía al crear una reserva o adjuntar un comprobante.**

En **Cloudflare Worker → Settings → Variables and secrets → Runtime** configurar:
- `RESEND_API_KEY`: **Secret**, clave privada de Resend. No almacenarla en GitHub, ni como variable pública.
- `MAIL_FROM`: **Variable** del tipo `Club de Amigos del Basket <rifas@TU-DOMINIO-VERIFICADO>`. Reemplazar el ejemplo por un remitente realmente validado en Resend.

Antes de enviar a compradores reales, verificar un dominio propio en [Resend](https://resend.com/domains), configurar los registros DNS solicitados y hacer una prueba de envío a una casilla controlada. La URL `*.workers.dev` es la dirección de la aplicación, **no** un dominio de correo propio verificable por el Club. Sin dominio validado, el modo de prueba puede restringir los destinatarios. No enviar claves por chat ni publicarlas.

El panel de ventas ahora informa si el servicio **aceptó** el mensaje o si quedó pendiente. Un fallo de correo **no revierte ni duplica el pago** y se puede utilizar el botón **Reenviar correo de confirmación** sobre una reserva confirmada. El botón de reenvío es una acción explícita del administrador y puede generar un segundo correo: usarlo solo cuando sea necesario. La respuesta exitosa de Resend confirma aceptación del envío, no entrega final en la bandeja de entrada. Para comprobar entrega, revisar los logs del proveedor.

## Correos de confirmación por Gmail

Después de confirmar un pago, el sistema intenta enviar el comprobante con los números mediante Gmail SMTP. El pago queda confirmado aunque Gmail no entregue el mensaje; el panel muestra el error y permite el reenvío manual.

En Cloudflare Workers → `cadb-rifas` → Settings → Variables and Secrets, guardar `GMAIL_APP_PASSWORD` como **Secret** (contraseña de aplicación de Google, nunca la contraseña normal). El remitente predeterminado es `clubamigosdelbasketush@gmail.com`; `GMAIL_USER` es opcional. No publicar la contraseña en GitHub. La compatibilidad con Node.js ya está habilitada en `wrangler.jsonc`.

El envío real requiere desplegar la versión actualizada y probar con una reserva de prueba confirmada, verificando la recepción y la opción de reenvío.
