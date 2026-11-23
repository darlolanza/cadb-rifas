# Arquitectura CADB Rifas — VPS con PostgreSQL

Participante → Cloudflare Tunnel → Next.js en VPS → PostgreSQL local.

El panel administrador utiliza cuentas internas y sesiones revocables almacenadas en PostgreSQL.
Los comprobantes se guardan en `DATA_DIR/comprobantes` fuera de la raíz pública; solo un administrador autenticado puede descargarlos mediante una ruta protegida. Las portadas se sirven desde `/api/portadas/[name]`.

La función `reserve_tickets` usa bloqueos de filas para impedir reservas simultáneas del mismo número. `review_reservation` transforma números reservados en vendidos después de verificar la transferencia bancaria, o los libera al rechazar. No existe caducidad automática de reservas.

Cloudflare no almacena datos del sorteo: solo túnel, DNS, HTTPS y protección HTTP. PostgreSQL escucha en localhost; Next.js en 127.0.0.1:3000.

Requisito de salida a producción: ejecutar pruebas concurrentes, revisar privacidad y IPRA, configurar Turnstile y respaldar la DB y los archivos privados.
