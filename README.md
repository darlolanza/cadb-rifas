# Club de Amigos del Basket · Rifas

Aplicación web original inspirada en el flujo de Rifalo.ar. **No contiene su código, logotipo ni recursos protegidos.** Construida para un único organizador: Club de Amigos del Basket (Ushuaia, Tierra del Fuego, Argentina).

> **Estado:** proyecto fuente entregable, no desplegado. No se han conectado credenciales de GitHub, Supabase ni un CBU real. La app arranca con un **modo demostración claramente marcado** cuando no hay credenciales. No recibe reservas ni dinero en ese modo.

## Lo que incluye

- Portada del Club y página pública por rifa (`/r/[slug]`).
- Creación, edición, publicación y cierre de campañas desde un único panel privado.
- Emisión configurable de **10 a 5.000 números** por rifa (fija después de crear).
- Grilla de números: **disponible / reservado / vendido**, con actualización cada 15 segundos.
- Selección de hasta **20 números por operación**.
- **Reserva atómica en PostgreSQL:** evita duplicados bajo concurrencia. Los números quedan **en standby SIN vencimiento automático** hasta aprobar o rechazar.
- Cobro por **transferencia al CBU del Club**. Se muestran banco, titular, CBU, alias e importe exacto en el comprobante de reserva. **El CBU queda congelado en cada reserva**: modificar los ajustes posteriormente no cambia los datos entregados a quienes ya reservaron.
- Subida de comprobantes JPG, PNG, WebP o PDF a **Supabase Storage privado**, con validación de tamaño y firma de archivo para evitar falsos formatos.
- Revisión manual por administrador, con referencia del movimiento bancario y declaración expresa de acreditación, nunca confirmación por foto automática.
- Rechazo de reserva libera números; confirmación los transforma en vendidos. Auditoría básica de decisiones.
- Dashboard: recaudación **confirmada**, números vendidos, pendientes, compradores únicos, tendencias de 14 días y rendimiento por campaña.
- Gestión de ventas con filtros, búsqueda, ver comprobantes privados (URL firmada por 60s) y **exportación CSV**.
- Login Supabase Auth restringido a `admin_users`.
- Correo de confirmación **opcional**, vía Resend con dominio verificado (no se envía sin configurar la integración).
- Protección contra bots mediante **Cloudflare Turnstile obligatoria en producción**; además existe límite por correo para reservas recientes.
- Diseño responsive aurinegro. Logotipo de balón **provisional** reemplazable por el emblema oficial del Club.

## 1. Ejecutar localmente

Requiere Node.js 22 y npm. Las versiones directas del proyecto están fijadas; al instalar por primera vez, generá y versioná el `package-lock.json` antes del despliegue. No fue posible generar el lockfile aquí por falta de acceso al registro npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Abrí `http://localhost:3000`: sin credenciales de Supabase verás una **demo con datos ficticios**. Podés explorar `/admin`, `/admin/ventas` y `/r/gran-rifa-del-club` sin publicar ni cobrar.

## 2. Crear base de datos en Supabase

1. Creá tu proyecto en https://supabase.com/ .
2. Abrí **SQL Editor** y ejecutá `supabase/migrations/202611210001_initial.sql` completo.
3. Configurá variables en `.env.local`:

   ```dotenv
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=TU-PUBLISHABLE-KEY
   SUPABASE_SERVICE_ROLE_KEY=TU-SERVICE-ROLE-KEY
   ```

4. En **Authentication → Users**, creá el usuario administrador con un email propio. Después, en el SQL Editor, ejecutá **sustituyendo el email**:

   ```sql
   insert into public.admin_users(user_id)
   select id from auth.users where email = 'TU-EMAIL-ADMIN'
   on conflict (user_id) do nothing;
   ```

5. Volvé a iniciar el servidor para salir del modo demo. Entrá a `/admin/login`.

**Seguridad:** nunca subir `.env.local`, claves privadas, contraseñas ni CBU sensible de una persona sin autorización. La clave `SUPABASE_SERVICE_ROLE_KEY` se usa exclusivamente desde rutas del servidor. Los buckets se crean con la migración; los comprobantes son privados.

## 3. Configurar los cobros por CBU

En `/admin/ajustes` ingresá los **datos reales de la cuenta bancaria del Club**: banco, titular, CBU de 22 dígitos, alias y contacto. No hay pasarela de cobros ni comisión incorporada: las transferencias se hacen desde el home banking o billetera de cada participante.

**La app NO consulta el saldo bancario ni puede acreditar transferencias automáticamente sin una API bancaria convenida.** El comprador adjunta el comprobante y el administrador **compara la acreditación real** en el banco antes de confirmar. El estado se mantiene `pending` mientras no se resuelva.

## 4. Crear y publicar rifas

1. Panel → **Nueva rifa**. Cargá motivo, premio, cantidad, precio, fecha e imagen. Se crea como **borrador**.
2. Configurá la cuenta bancaria del Club.
3. Verificá permisos legales y completá **referencia de autorización** del sorteo.
4. Panel → **Mis rifas** → **Publicar**. La migración exige referencia legal y CBU antes de permitir la publicación.
5. Compartí `https://tu-dominio/r/tu-slug` por WhatsApp, Instagram o QR.
6. En **Ventas y reservas**, revisá comprobantes y el movimiento bancario. Aprobá con su referencia o rechazá y liberá.

**Una reserva no expira sola.** Conviene establecer un procedimiento de revisión periódica para evitar bloqueos prolongados y definir plazos en las bases de cada sorteo.

## 5. Activar verificación anti-spam (requerido en producción)

Creá un widget Turnstile en https://dash.cloudflare.com/ y agregá:

```dotenv
NEXT_PUBLIC_TURNSTILE_SITE_KEY=...
TURNSTILE_SECRET_KEY=...
```

La ruta de reservas **rechaza nuevas reservas en producción** si no tiene `TURNSTILE_SECRET_KEY`. Para operar a escala se recomienda sumar rate limiting por IP y monitoreo de abuso a nivel infraestructura.

## 6. Opcional: correo de confirmación

Si querés enviar confirmaciones automáticas al **aprobar** pagos, obtené una API key de Resend y verificá un dominio remitente:

```dotenv
RESEND_API_KEY=...
MAIL_FROM=Rifas Club Basket <rifas@tu-dominio.com>
```

Si el envío de email falla, **la venta confirmada sigue siendo válida** y se puede volver a enviar desde la ruta protegida `POST /api/admin/reservas/[id]/reenviar` (opción de interfaz pendiente de conectar). Sin esas variables, la app no intenta mandar correos.

## 7. Publicar en GitHub y desplegar

El repositorio de destino es **https://github.com/darlolanza/cadb-rifas**. Si el repositorio ya tiene archivos o commits, primero clonalo y copiá el contenido del proyecto dentro, para evitar sobrescribir trabajo existente. En un repositorio vacío, con Git instalado:

```bash
git init
git branch -M main
git add .
git commit -m "Primera versión rifas Club Amigos del Basket"
# Repositorio designado para este proyecto:
git remote add origin https://github.com/darlolanza/cadb-rifas.git
git push -u origin main
```

Para alojar la web, conectá ese repo en **Vercel**, cargá las variables privadas de Supabase en Project Settings → Environment Variables, y definí `NEXT_PUBLIC_SITE_URL` con el dominio definitivo. Configurá Turnstile también para el dominio final.

**No publiques las rifas antes de revisar:** dominio, permisos IPRA, condiciones del sorteo, privacidad de datos de compradores, flujo completo con dos usuarios concurrentes y verificación bancaria real.

## Pruebas y límites

```bash
npm test
npm run typecheck
npm run build
```

La app incluye pruebas de sintaxis y validaciones esenciales, más workflow de CI en GitHub Actions. **No se pudo ejecutar `npm install`, `npm run typecheck` ni `npm run build` en este entorno** por indisponibilidad de npm; hace falta verificar el resultado tras descargar las dependencias. **No se ha completado una prueba de extremo a extremo con un proyecto Supabase real** ni pruebas de seguridad con volumen o pentesting: son imprescindibles antes de vender números al público.

### Legal (Tierra del Fuego)

Para realizar rifas en Tierra del Fuego, consultar el reglamento y trámite del IPRA: https://www.ipra.gov.ar/web/rifas-2/ y https://www.ipra.gov.ar/web/tramite/solicitud-rifas-beneficas/ . Una referencia en el formulario **no equivale** a un permiso verificado por el sistema.

### Rutas principales

| Ruta | Uso |
|---|---|
| `/` | Sitio público, campañas |
| `/r/[slug]` | Página pública, números y reserva |
| `/reserva/[id]?clave=...` | Estado privado de reserva, CBU y comprobante |
| `/admin/login` | Acceso privado |
| `/admin` | KPIs generales y gráficos |
| `/admin/analiticas` | Análisis de ingresos y campañas |
| `/admin/ventas` | Aprobar/rechazar y exportar |
| `/admin/rifas` | Crear, editar, publicar, cerrar |
| `/admin/ajustes` | Cuenta bancaria del Club |


## Vincular GitHub desde ChatGPT

La conexión de GitHub de ChatGPT debe tener permiso sobre **darlolanza/cadb-rifas**, no solamente sobre repositorios de la organización ULOCKER. Revisá las instalaciones de GitHub Apps en https://github.com/settings/installations y autorizá la aplicación correspondiente para la cuenta personal y este repositorio. No compartas contraseñas ni tokens en el chat.

## Cuando crees el proyecto nuevo de Supabase

Creá un proyecto separado (por ejemplo, `cadb-rifas`) para que los datos de reservas, compradores y recaudación del Club no se mezclen con otros proyectos. La migración está en `supabase/migrations/202611210001_initial.sql`. Identificá el proyecto por su nombre o referencia, **nunca envíes por chat la clave `service_role`**, contraseñas de base de datos o claves secretas.
