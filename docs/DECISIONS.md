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

---

## Bloque B1 — Shell y Dashboard (19 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Gráficos con `recharts` (`components/dashboard/trend-chart.tsx`):** línea monocromática (`#0D0D0D` claro / `#EDEDED` oscuro) con relleno degradado suave y serie comparativa del periodo anterior punteada (`--chart-prev`), respetando el Anexo B §3 y §11.
- **Ampliación de repositorios (`repositories/interfaces.ts` y `local.ts`):** se expusieron repositorios filtrados por `organization_id` para `opportunities`, `sale_payments`, `activities`, `contact_events`, `visitors`, `sessions`, `attribution`, `appointment_types`, `card_links` y `form_submissions`, manteniendo intactas todas las interfaces de B0.
- **Cálculo financiero sin conversión de monedas (`domain/dashboard.ts`):** siguiendo el Anexo A §10, los totales se agrupan por moneda (`soldCents`, `collectedCents`, `pendingCents` y `overdueCents` calculado al vuelo según `due_date < hoy`).
- **Visibilidad de cobros por plan (`crm_payments`):** en la Fase A se muestran los totales locales calculados para validar la distinción financiero-contable del PRD §18 criterio #3, acompañados de una nota explícita cuando el plan actual no tiene `crm_payments` (`FREE`/`STARTER`). La restricción interactiva completa se activa en B10/B13.
- **Navegación del shell (`components/shell/app-shell.tsx`):** barra lateral de `256px` con los módulos reales del PRD §10 y Anexo B §6.4 (Dashboard, Tarjeta virtual, Embudos, Biblioteca, Formularios, Calendario, CRM, Analítica, Integraciones, Configuración y Ayuda), tarjeta de actualización de plan al pie para `FREE` y `STARTER`, buscador global en tiempo real, campana de alertas reales y menú de usuario con tema, idioma y salida.
- **Vistas base de módulos futuros (`components/shell/module-preview.tsx`):** muestran únicamente los conteos reales en `IndexedDB` y el bloque asignado, sin adelantar ni simular lógica de B2–B14.

