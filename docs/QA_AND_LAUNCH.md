# Scale Sales Pro (SSP) — Informe de QA Fase A y Checklist de Lanzamiento Fase B

Fecha: 21 de diciembre de 2026  
Estado Fase A: **Completada (B0–B15)**

## 1. Cobertura funcional verificada (Fase A — prototipo local IndexedDB)

| Bloque | Módulo | Estado | Notas clave |
|---|---|---|---|
| B0 | Fundaciones, Branding ScaleV3, i18n, 65 tablas IndexedDB | Completo | Claro/oscuro, ES/EN, repositorios intercambiables |
| B1 | Dashboard ejecutivo y shell de navegación | Completo | KPIs por moneda, alertas, buscador global |
| B2 | Motor del constructor visual (B2.1–B2.5) | Completo | Estilos por dispositivo (desktop/tablet/mobile) |
| B3 | Biblioteca y pop-ups | Completo | Plantillas, bloques guardables, favoritos |
| B4 | Guardado, publicación separada y versiones | Completo | Snapshots públicos inmutables, autoguardado |
| B5 | Gestión de embudos | Completo | CRUD, duplicar, archivar, orden, `next_page` |
| B6 | Tarjeta virtual | Completo | 11 bloques, preview móvil, QR local, sello FREE |
| B7 | Formularios y scoring por reglas | Completo | 4 tipos, lógica condicional, upsert con tope |
| B8 | Calendario y reservas | Completo | Sin tope mensual de citas en ningún plan |
| B9 | Tracking y atribución | Completo | Visitantes, sesiones, UTM first/last touch |
| B10 | CRM completo por plan | Completo | Contactos, Kanban, ventas, cuotas, bloqueos sin borrado |
| B11 | Analítica | Completo | Paleta ScaleV3, CSV seguro contra fórmulas |
| B12 | Integraciones y dominios | Completo | 13 proveedores sin secretos, DNS simulado, Resend simulado |
| B13 | Billing | Completo | Checkout Hotmart simulado, `activation_3m`, webhooks idempotentes |
| B14 | Super Admin | Completo | MRR/ARR/Churn/Conversión, 5 orgs demo sin PII, `audit_log` |
| B15 | QA y lanzamiento | Completo | Auditoría de seguridad, paridad ES/EN, build y lint limpios |

## 2. Resultados de auditoría QA Fase A

- **Seguridad y aislamiento de secretos:**
  - `0` fugas de claves API, tokens, credenciales de Supabase o Firebase en el código.
  - `0` usos de `window.alert`, `window.confirm`, `window.prompt`, `window.open`, `eval` o `new Function`.
  - `0` usos directos de `localStorage`, `sessionStorage` o `indexedDB` dentro de `components/`.
  - Único `dangerouslySetInnerHTML`: script estático `themeInitScript` en `app/layout.tsx` para evitar parpadeo de tema oscuro (sin entrada de usuario).
  - `0` llamadas `console.log`, `console.debug` o `console.info` residuales.
  - Todas las exportaciones CSV neutralizan fórmulas (`=`, `+`, `-`, `@`, `\t`, `\r`).
  - Privacidad Super Admin: `listAllContactsMeta()` expone únicamente `{ organization_id, is_locked_by_plan }` sin PII.
- **Idiomas (ES/EN) y copy:**
  - Paridad estructural aproximada exacta (`~2550` claves en `i18n/es.ts` y `i18n/en.ts`).
  - Limpiadas 7 notas residuales `"Próximo bloque tras tu aprobación..."` / `"Next block after approval..."` en B2, B3, B4, B5, B6, B7 y B14.
- **Metadata y SEO base:**
  - `metadata.json` y `app/layout.tsx` sincronizados con `"Scale Sales Pro"` y descripción oficial.
- **UI y responsive:**
  - Tokens de color y superficies ScaleV3 (modo claro y oscuro) y variables `--chart-1..6`.
  - Modales con cierre accesible y estados de carga/vacío consistentes en todos los módulos.

## 3. Checklist obligatorio para Fase B (Supabase + Producción)

Ejecutar únicamente cuando se autorice iniciar la Fase B:

1. **Base de datos y RLS (Supabase PostgreSQL):**
   - Crear las 65 tablas del Anexo A en el orden de dependencias §16.
   - Habilitar RLS en todas las tablas con aislamiento estricto por `organization_id`.
   - Ejecutar prueba automatizada de aislamiento con **dos organizaciones** (Owner A no lee ni escribe datos de Org B).
   - Validar `platform_admins` y escritura en `audit_log` / `webhook_events` / `integration_secrets` exclusivamente desde servidor (service role / RPC).
2. **Autenticación y roles:**
   - Conectar Supabase Auth (email/password, recuperación de contraseña, verificación de email).
   - Reemplazar `localAuthService` y validar roles `owner` / `member` / `platform_admin` en backend.
3. **Almacenamiento y media:**
   - Migrar avatares, logotipos, imágenes de bloques y recursos a Supabase Storage con políticas por organización y límites de tamaño/MIME.
4. **Billing real (Hotmart):**
   - Conectar checkout hospedado de Hotmart (planes `STARTER` USD 29/290, `PRO` USD 79/790 y oferta `activation_3m` USD 20 solo ventas propias).
   - Endpoint webhook server-side verificando firma/`hottok` e idempotencia estricta por `(provider, external_event_id)`.
   - Reconciliación automática de `is_locked_by_plan` y recordatorios de impago vía Resend.
5. **Integraciones y dominios propios:**
   - Activar Resend real (`email_log` con estado de entrega/rebote) y cifrar credenciales en `integration_secrets`.
   - Integrar verificación DNS/SSL real mediante API de Vercel (`custom_domains`).
   - Implementar envío real de `outbound_webhooks` con firma HMAC, reintentos y backoff.
6. **Observabilidad, backups y E2E:**
   - Configurar backups automáticos diarios de PostgreSQL y prueba de restauración.
   - Activar monitoreo de errores, latencia y logs estructurados (sin PII).
   - Ejecutar suite end-to-end (Playwright) sobre registro, onboarding, publicación de embudo, reserva, captura CRM, cambio de plan y Super Admin.
   - Configurar retención de `audit_log` por 24 meses.
7. **Decisiones de producto pendientes en PRD antes de lanzamiento público:**
   - PRD #3: alcance definitivo de Google Calendar, Zoom y Google Meet.
   - PRD #4: hosting de vídeo propio vs embebido por URL.
   - PRD #7: lista final de integraciones activas el día 1.
   - PRD #11: alcance MVP de retención de vídeo y profundidad de scroll en VSL.
