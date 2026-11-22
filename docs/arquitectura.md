# Arquitectura y decisiones

```
Visitante → Next.js /r/[slug] → API pública → Supabase PostgreSQL (service_role en servidor)
      │                                    ↓
      ├─ Selecciona números → /api/reservas → reserve_tickets() (transacción con locks)
      │                                    ↓
      └─ Reserva secreta → /reserva/[id] → CBU del Club / comprobante → Storage privado

Admin → Supabase Auth (cookie SSR) → validación admin_users → panel / API privada
      │
      ├─ Consulta comprobante → enlace firmado 60 s
      ├─ Verifica acreditación en home banking (fuera de la app)
      ├─ Confirma → review_reservation() → tickets.sold + audit_log + correo opcional
      └─ Rechaza → review_reservation() → tickets.available + audit_log
```

## Invariantes

- Un ticket tiene una única combinación `(raffle_id,number)`.
- Una reserva en estado `pending` mantiene su número en `tickets.status='reserved'` sin expiración automática.
- Todas las escrituras sensibles se hacen desde rutas server y vía `service_role`; nunca se envía esa clave al navegador.
- Un comprobante no es acreditación: la confirmación exige declaración del admin + referencia de movimiento bancario.
- La recaudación del panel **excluye** las reservas pendientes y rechazadas.
- `reservations.token_hash` almacena hash SHA-256, no el token plano del comprador; el token se entrega una vez en enlace privado.
- `comprobantes` es bucket privado; URLs de lectura de 60 segundos sólo para admin.
- No se permiten datos de comprador desde consultas públicas.

## Pendientes antes de producción

- Pruebas de reserva simultánea contra PostgreSQL de Supabase con dos clientes reales.
- Configurar Cloudflare Turnstile y límites de frecuencia de red.
- Verificar autorización IPRA y tratamiento de datos personales según normativa aplicable.
- Crear identidad gráfica oficial y textos del Club; el isotipo de balón actual es ilustrativo.
- Verificar el CBU institucional contra documentación del Club.
- Probar emails con proveedor configurado y dominio autorizado.
- Monitoreo de errores y backups; política de retención de comprobantes.
- Ensayos con carga y pruebas de seguridad antes de lanzar públicamente.
