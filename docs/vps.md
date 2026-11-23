# CADB Rifas en VPS + PostgreSQL local + Cloudflare Tunnel

> El VPS ejecuta Next.js y PostgreSQL. Cloudflare solamente publica el dominio y protege HTTP/HTTPS. No usar Workers para esta versión. **No modifiques las bases de datos existentes del servidor**.

## 1. Requisitos

- Linux con Node.js 22+ y PostgreSQL 14 o posterior.
- SSH con permisos para crear un usuario de sistema y una base aislada.
- Un dominio que controles y hayas incorporado al DNS de Cloudflare.
- Salida a Internet para `npm`, Neon no es necesario.

## 2. Base PostgreSQL independiente

En una consola del VPS (no en tu PC), usando un administrador de PostgreSQL:

```bash
sudo -u postgres psql -c "CREATE ROLE cadb_rifas LOGIN;"
sudo -u postgres psql -c "CREATE DATABASE cadb_rifas OWNER cadb_rifas;"
```

Para evitar errores de comillas, la forma más fiable de poner contraseña es:

```bash
sudo -u postgres psql
\password cadb_rifas
\q
```

Se recomienda dejar PostgreSQL escuchando únicamente en localhost (puerto 5432), no exponerlo al exterior. Creá un usuario de sistema para la app y un directorio privado de archivos:

```bash
sudo useradd --system --home /opt/cadb-rifas --shell /usr/sbin/nologin cadbapp
sudo mkdir -p /opt/cadb-rifas /var/lib/cadb-rifas/archivos
sudo chown -R cadbapp:cadbapp /opt/cadb-rifas /var/lib/cadb-rifas
sudo chmod 700 /var/lib/cadb-rifas/archivos
```

## 3. Instalar la aplicación

```bash
# Como el repositorio es privado, usá una clave SSH de GitHub autorizada.
# Cloná con tu usuario SSH habitual, no con root:
git clone --branch feature/vps-postgres-local --single-branch git@github.com:darlolanza/cadb-rifas.git
sudo cp -a cadb-rifas/. /opt/cadb-rifas/
sudo chown -R cadbapp:cadbapp /opt/cadb-rifas
cd /opt/cadb-rifas
sudo -u cadbapp npm install --no-audit
sudo -u cadbapp cp .env.example .env.local
sudo chmod 600 .env.local
sudo chown cadbapp:cadbapp .env.local
```

Editá `/opt/cadb-rifas/.env.local` **dentro del VPS** para colocar `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL` (dominio real) y `DATA_DIR`. Si la contraseña Postgres contiene símbolos especiales, codificalos correctamente en la URL de conexión. **No pegues contraseñas ni la URL completa en chats, GitHub o registros públicos.**

```bash
# Solo a la base nueva cadb_rifas. PostgreSQL solicita contraseña interactivamente.
sudo -u cadbapp psql -h 127.0.0.1 -U cadb_rifas -d cadb_rifas \
 -v ON_ERROR_STOP=1 -f /opt/cadb-rifas/db/migrations/001_initial.sql
```

La cadena `DATABASE_URL` se guarda en `.env.local` para Next.js y el script del administrador. No la pegues en terminales o registros compartidos.

## 4. Crear el administrador

No existe registro libre: el administrador se crea localmente, con una contraseña cifrada mediante scrypt y sesiones revocables en PostgreSQL.

```bash
cd /opt/cadb-rifas
read -r -s -p 'Nueva contraseña de administrador (mínimo 14 caracteres): ' ADMIN_PASSWORD; echo
sudo -u cadbapp env ADMIN_PASSWORD="$ADMIN_PASSWORD" node --env-file=.env.local scripts/create-admin.mjs tu-correo@ejemplo.com
unset ADMIN_PASSWORD
```

## 5. Ejecutar Next.js en localhost

```bash
cd /opt/cadb-rifas
sudo -u cadbapp npm run build
sudo cp deploy/cadb-rifas.service /etc/systemd/system/cadb-rifas.service
sudo systemctl daemon-reload
sudo systemctl enable --now cadb-rifas
curl --fail http://127.0.0.1:3000/api/health
sudo journalctl -u cadb-rifas -n 50 --no-pager
```

La aplicación usa el puerto 3000 ligado a `127.0.0.1`; no habilites ese puerto en el firewall público. Ajustá el puerto en el servicio si 3000 está ocupado por otra aplicación. **Verificá el usuario de systemd y las rutas antes de activar el servicio.**

## 6. Cloudflare Tunnel

En https://one.dash.cloudflare.com/ ingresá a **Networking → Tunnels → Create a tunnel** (en algunas cuentas figura en Networks / Connectors). Elegí Cloudflared y copiá el comando de instalación específico que muestra Cloudflare para Linux. **No compartas el token** del túnel.

Agregá una *Published application route*:

- Hostname: `rifas.TU-DOMINIO.com` (dominio propio bajo Cloudflare).
- Type: HTTP.
- Service URL: `http://127.0.0.1:3000`.

Cloudflare genera o vincula el registro DNS del túnel. Comprobá `https://rifas.TU-DOMINIO.com/api/health`, y que la ruta `/admin/login` responde. El URL anterior `*.workers.dev` no se convierte automáticamente en dominio de Tunnel.

En Cloudflare activá la protección WAF, límites de solicitud para `/api/auth/login` y `/api/reservas`, y creá un widget Turnstile para el dominio final. Configurá `NEXT_PUBLIC_TURNSTILE_SITE_KEY` y `TURNSTILE_SECRET_KEY` en el VPS; recompilá si cambian variables `NEXT_PUBLIC_*`.

## 7. Seguridad y copias de seguridad

- SSH con claves, actualizaciones automáticas, usuario de aplicación sin privilegios.
- DB en `127.0.0.1:5432` solamente; app en `127.0.0.1:3000` solamente.
- No permitir que una URL externa conecte directamente a `3000`, evitando el WAF.
- Respaldar **ambos**: `pg_dump` de la DB `cadb_rifas` y `DATA_DIR` (comprobantes/portadas), con cifrado y copia fuera del VPS.
- Probar recuperación y permisos; no guardar los respaldos en la raíz pública.
- Verificar HTTPS, sesión del administrador, concurrencia de reservas, registro de pagos y permisos IPRA antes de habilitar ventas reales.

La plataforma arranca en modo demo si falta `DATABASE_URL`, `DATA_DIR` o Turnstile en producción. La existencia de una base y un dominio no sustituye las pruebas funcionales ni la revisión legal.
