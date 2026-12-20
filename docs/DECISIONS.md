# Scale Sales Pro — Decisiones Técnicas (Fase A)

Este documento registra las decisiones de arquitectura, datos, diseño y alcance tomadas bloque por bloque para facilitar el mantenimiento y la migración futura a la Fase B (Supabase).

---

## Bloque B0 — Fundaciones (19 de diciembre de 2026)

### Decisiones confirmadas por Ivan antes de iniciar B0
1. **Estilo inicial de páginas nuevas (`style_presets`):** prevalece el **Anexo B (System Branding ScaleV3)** sobre el ejemplo JSON antiguo del Anexo C (`#2848F0`/Poppins). El preset por defecto arranca con fondo `#FFFFFF`, texto `#0D0D0D`, secundario `#5D5D5D`, botón `#181818` con texto `#FFFFFF`, fuente `Inter` y radio `8px`.
2. **Tipografía del panel:** se carga **Inter** mediante `next/font/google` con la pila del sistema (`-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`) como respaldo, y monoespaciada `ui-monospace, SF Mono, Menlo`.
3. **Lead no calificado en formularios (aplica en B7):** configurable por formulario entre mensaje predeterminado editable o redirección a una URL externa validada.
4. **Datos iniciales de Fase A:** se precarga una cuenta de demostración (`elena@scalesales.demo` / `demo1234`, plan `FREE`) con embudo de 5 páginas, tarjeta virtual, formulario, tipo de cita, 12 contactos, 6 citas, 4 oportunidades, 3 ventas, 4 pagos y eventos de tracking.

### Decisiones técnicas de implementación
- **Cliente IndexedDB propio sin dependencias extra (`lib/db/indexeddb.ts`):** se creó un wrapper tipado sobre la API nativa de IndexedDB para controlar exactamente los 65 *object stores* del Anexo A v1.4, sus índices (`by_organization_id`, índices únicos de idempotencia y slug) y transacciones multi-store.
- **Almacenes técnicos separados para Fase A:** `_local_auth_accounts` y `_local_media_blobs` no forman parte de las tablas SQL de Supabase; se usan exclusivamente para simular credenciales locales (con hash simple no criptográfico) y almacenar blobs binarios. En Fase B se reemplazan por Supabase Auth y Supabase Storage.
- **Uso estricto de `localStorage` (`lib/db/local-storage.ts`):** limitado a `ssp_session_user_id`, `ssp_active_org_id`, `ssp_theme`, `ssp_preauth_locale` y `ssp_seed_version`. Ningún componente accede a `localStorage` ni `IndexedDB` directamente.
- **Anti-FOUC del tema oscuro:** `app/layout.tsx` incluye un script mínimo síncrono antes de hidratación para leer `ssp_theme` y aplicar `.dark` sobre `<html>`, conectado con `@custom-variant dark (&:where(.dark, .dark *));` en Tailwind v4.
- **Internacionalización (`i18n/`):** diccionarios tipados `es.ts` (por defecto) y `en.ts`, verificados por el tipo `TranslationDictionary` para impedir claves faltantes o texto fijo en componentes.
- **Validación de respaldos (`zod`):** exportar/importar JSON valida estructura y `schema_version` antes de restaurar las 65 tablas del Anexo A.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B0
- `plan_entitlements` iniciales (`max_funnels`, `max_pages`, `max_forms`, `max_custom_domains`, `max_users`) tomados del Anexo A §4 (aún sujetos a reconfirmación final antes de producción).
- Hash simulado local en `domain/ids.ts` solo para no guardar contraseñas en texto plano durante la simulación.
- Selector de tema (`Claro` / `Oscuro` / `Sistema`) accesible en barra superior y en Configuración → Perfil.

### Contrato de migración a Fase B (Supabase)
1. Crear las 65 tablas en PostgreSQL respetando los nombres `snake_case` de `types/database.ts`.
2. Activar RLS por `organization_id` y mover `platform_admins`, `webhook_events`, `integration_secrets`, `audit_log` y datos de cobro de afiliados a acceso solo servidor.
3. Implementar `repositories/supabase.ts` cumpliendo las mismas interfaces de `repositories/interfaces.ts`.
4. Reemplazar `localAuthService` por Supabase Auth y `localBackupService` por la importación directa del archivo JSON exportado.
