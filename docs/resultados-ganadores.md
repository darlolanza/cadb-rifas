# Resultados finales y enlaces privados

- La pantalla final se abre cuando el último premio se confirma; también desde Sorteos y resultados.
- La presentación pública separada muestra solo títulos y números confirmados, nunca contactos ni enlaces. Los bonos de prueba quedan fuera de esa ruta pública.
- El panel autenticado consulta el número vendido y su reserva acreditada. Los enlaces se obtienen solo mediante un POST autenticado y no se prerenderizan.
- Para reservas nuevas, el hash existente sigue siendo el único verificador público. El token original se almacena aparte mediante AES-256-GCM (nonce aleatorio, etiqueta de autenticación y hash asociado). La creación de reserva y su ciphertext se realizan atómicamente.
- Para reservas antiguas, se emite un token adicional aleatorio cuyo hash se guarda con el administrador emisor. En confirmaciones parciales se utiliza el padre. No se modifican los hashes originales.
- El botón de WhatsApp solo abre un borrador; no envía automáticamente.

## Despliegue
1. Probar la migración `neon/migrations/20261230_recoverable_reservation_links.sql` en una rama aislada.
2. Aplicar la migración aditiva antes de desplegar el código.
3. Definir un secreto independiente `RESERVATION_LINK_ENCRYPTION_KEY` de 32 bytes aleatorios, codificados en 64 caracteres hexadecimales, en Cloudflare. Guardar una copia segura fuera del repositorio. No rotar ni reemplazar sin un plan de recifrado de los tokens históricos.
4. Compilar y desplegar. Si falta el secreto, se bloquean las reservas nuevas de forma segura en lugar de crear enlaces no recuperables. Los enlaces existentes siguen funcionando.
5. Verificar respuesta pública, redirección admin sin sesión, rechazo de POST anónimo y estado de reservas sin revelar datos.
6. Un rollback del código no requiere revertir la migración ni eliminar la tabla.
