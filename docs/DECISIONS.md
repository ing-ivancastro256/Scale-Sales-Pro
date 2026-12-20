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

---

## Bloque B2.1 — Modelo JSON versionado, migraciones y renderizador compartido (19 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Esquema único versionado (`domain/builder/schema.ts`):** `CURRENT_SCHEMA_VERSION = 1` con jerarquía fija del Anexo C (`página -> sección -> columna -> (elemento | columnas internas -> columna -> elemento)`), máximo 1 nivel de `inner_columns` y titulares restringidos a `H1–H4` (sin `H5`/`H6` ni elemento subtítulo).
- **Validación defensiva con `zod` (`validatePageDocument`):** nunca lanza excepciones; detecta `invalid_structure`, `duplicate_id`, `unknown_node_type`, `multiple_h1` y `unsafe_url` (`sanitizeExternalUrl` bloquea esquemas `javascript:`, `vbscript:` y `data:` inseguros).
- **Migraciones versionadas (`domain/builder/migrations.ts`):** ejecutor incremental (`vN -> vN+1`, incluye `0 -> 1`) y `normalizePageSettings` aplicando los defaults del **Anexo B §9** (`#FFFFFF`, `#0D0D0D`, `#5D5D5D`, botón `#181818` texto `#FFFFFF`, `Inter`, radio `8px`).
- **Renderizador puro compartido (`renderer/registry.tsx` y `renderer/page-renderer.tsx`):** cero imports del editor ni acceso a almacenamiento local. Implementa los 4 elementos mínimos de B2.1 (`heading` H1–H4, `paragraph`, `image` con `referrerPolicy="no-referrer"` y placeholder seguro, `button` con acciones `next_page`/`specific_page`/`external_url`/`anchor` y preservación de query/UTM) más `UnknownNodeFallback` para nodos futuros.
- **Aislamiento visual respecto al panel ScaleV3:** `PageRenderer` fija `colorScheme: 'light'` y aplica únicamente los tokens propios de la página del cliente (`settings`), por lo que no hereda el modo oscuro del panel.
- **Banco de verificación dual en Embudos (`components/builder/b21-preview-workbench.tsx`) y ruta pública independiente (`/app/preview/[funnelSlug]/[pageSlug]/page.tsx`):** el usuario puede inspeccionar el JSON v1, la validación en vivo, el renderizador integrado en `desktop`/`tablet`/`mobile` (usando páginas reales de `IndexedDB` o el ejemplo con `inner_columns` y `future_widget_v9`) y abrir la ruta pública sin sidebar ni editor mediante `<Link>` (sin `window.open` por restricciones de iframe).
- **Servicio de resolución de vista previa (`services/preview.ts`):** evita que los componentes de la ruta pública accedan a `IndexedDB` o `localStorage` directamente.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B2.1
- Etiqueta discreta flotante de retorno al panel (`Volver al panel`) en la esquina inferior derecha de `/preview/[funnelSlug]/[pageSlug]` solo para pruebas de Fase A (se retira en dominios públicos de Fase B).
- Nodo de prueba intencional `future_widget_v9` incluido en `createSampleB21Document()` para demostrar que tipos desconocidos muestran un placeholder seguro sin romper la página (Anexo C criterio #21).
- Botón de copia rápida del JSON y selector de fuente en Embudos para comparar el documento demo con las 5 páginas reales precargadas en `IndexedDB`.

---

## Bloque B2.2 — Lienzo editable, ribbons, navegador de estructura y acciones (19 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Operaciones inmutables del árbol (`domain/builder/operations.ts`):** funciones puras para `locateNode`, `duplicateNode` (copia exacta justo debajo del original con IDs nuevos en todo el subárbol), `deleteNode`, `moveNode` (`up`/`down` entre hermanos), `insertSectionAtEnd`, `insertInnerColumnsIntoSelection` (garantiza un solo nivel de anidamiento) e `insertElementIntoSelection` (siguiendo Anexo C §10.1).
- **Reutilización estricta del renderizador puro (`components/builder/editable-canvas.tsx`):** el lienzo editable invoca `renderElementNode` de `renderer/registry.tsx`, evitando duplicar código de presentación entre editor y vista pública. En modo **Vista previa** se oculta toda la interfaz del editor y se monta directamente `<PageRenderer />` (criterio #26).
- **Ribbons y colores de selección (`components/builder/node-ribbon.tsx`):** reutilizan los tokens del Anexo B (`--editor-select-section` → `warning` naranja para secciones y columnas internas; `--editor-select-element` → `info` azul para elementos). Nunca se filtran a la vista previa ni a la ruta pública.
- **Navegador de estructura sincronizado (`components/builder/structure-tree.tsx`):** árbol expandible/contraíble con nombres legibles (nivel H1–H4 + extracto de texto), sincronización bidireccional con el lienzo, desplazamiento suave (`scrollIntoView`) al seleccionar nodos y acciones rápidas (subir, bajar, duplicar, eliminar).
- **Guardado real de borrador (`services/builder.ts`):** el botón **Guardar** persiste `funnel_pages.draft_content` mediante `localRepositories.funnelPages.upsert` sin modificar `status` ni `published_snapshot_id` (Guardar y Publicar permanecen independientes).
- **Aislamiento de sesión por página (`key={activePage.id}`):** evita efectos síncronos de `setState` al cambiar de página y protege cambios pendientes con `ConfirmDialog` y `beforeunload`.
- **Acceso conservado al inspector B2.1:** el botón `JSON` en la barra superior permite verificar el JSON versionado y sus validaciones en cualquier momento.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B2.2
- Confirmación modal solo al eliminar contenedores (`sección` o `columnas internas`); los elementos individuales se eliminan al instante para agilizar la edición (Anexo C §19.5; *Deshacer* llega en B2.5).
- Pestaña **Agregar** por clic para probar secciones de 1–4 columnas, columnas internas de 1 nivel y los 4 elementos base antes de añadir arrastrar y soltar (B2.3).
- Aviso de cambios pendientes (`beforeunload` + diálogo al cambiar de página) antes del autoguardado de B4.

---

## Bloque B2.3 — Arrastrar y soltar (19 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Elección de librería (`@dnd-kit/core` + `@dnd-kit/utilities`):** elegida frente a implementar *pointer events* manuales por ser ligera, compatible con React 19, contar con sensores de puntero y teclado accesibles, cancelación nativa con `Escape`, `DragOverlay` limpio y tipado estricto en `data` para validar destinos permitidos sin sacrificar mantenibilidad.
- **Lógica pura de validación y movimiento (`domain/builder/dnd.ts`):** `isDropValid` aplica la matriz de destinos del Anexo C §10.3 y §10.5: las secciones solo se sueltan entre secciones; las columnas internas solo dentro de columnas principales (1 nivel máximo); los elementos solo dentro de columnas o columnas internas. Además bloquea ciclos y destinos redundantes. `applyDropOperation` es inmutable: conserva ID y todas las propiedades al mover nodos existentes y asigna IDs nuevos al insertar desde el catálogo.
- **Líneas guía exactas y tokens (`components/builder/dnd-slots.tsx`):** reutiliza `--editor-select-section` (naranja) con texto `«Soltar aquí»` para secciones y `--editor-select-element` (azul) con texto `«Insertar [nombre] aquí»` para elementos y columnas internas. Todo elemento visual del arrastre vive exclusivamente en el editor; `renderer/registry.tsx` y `renderer/page-renderer.tsx` permanecen sin cambios.
- **Doble interacción en catálogo y sincronización bidireccional:** `CatalogDraggableItem` conserva el clic para insertar (B2.2) gracias a `activationConstraint: { distance: 6 }` en `PointerSensor`, y habilita arrastre directo hacia el lienzo o el árbol de estructura. Tanto `EditableCanvas` como `StructureTree` exponen asas `GripVertical` y zonas de soltado sincronizadas.
- **Detección de colisión (`pointerWithin` + respaldo `closestCenter`):** prioriza puntero exacto para acertar en ranuras estrechas dentro de columnas y usa `closestCenter` como respaldo para arrastre con teclado.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B2.3
- Cancelación explícita de arrastre con tecla `Escape` (sin deseleccionar el nodo activo durante el arrastre).
- Restricción de 1 solo nivel para `inner_columns` también forzada en `isDropValid` e `insertColumnChild`.
- Umbral de activación `distance: 6` px para evitar arrastres accidentales al hacer clic en elementos del catálogo.
- Indicador flotante `DragOverlay` con nombre del nodo y recordatorio `Esc para cancelar`.

---

## Bloque B2.4 — Catálogo completo, inspector y pestaña Página (19 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Catálogo oficial completo (`domain/builder/catalog.ts`):** las 8 estructuras (sección 1–4 col. y columnas internas 1–4 col.) y los 20 elementos organizados en 5 categorías (*Texto*, *Multimedia*, *Conversión*, *Formularios y reservas*, *Otros*). Sin elemento «subtítulo» y sin titulares H5/H6.
- **Validación contra catálogo completo (`FULL_CATALOG_ELEMENT_TYPES`):** `PageRenderer`, `BuilderWorkspace` y `B21PreviewWorkbench` validan contra los 20 tipos oficiales manteniendo el *fallback* seguro para nodos desconocidos (`future_widget_v9`).
- **Editor de texto seguro sin HTML crudo (`rich_text`):** estructurado como arreglos tipados `RichTextBlock` / `RichTextSegment` renderizados como nodos React seguros (cero `dangerouslySetInnerHTML`), con URLs de enlaces validadas mediante `sanitizeExternalUrl`.
- **Adaptadores de vídeo (5 proveedores):** `resolveVideoEmbedUrl` genera URLs de incrustación seguras para `youtube`, `vimeo`, `wistia`, `bitturbo` y `panda_video`.
- **Verificación de *share-intent* de Instagram (Anexo C §23 #8):** Instagram no ofrece una URL pública oficial de compartir contenido en web. En modo **Botones para compartir**, `buildSocialShareUrl` abre el perfil configurado si existe o copia la URL de la página al portapapeles con confirmación visual.
- **Servicio dedicado para cuenta regresiva *evergreen* (`services/countdown.ts`):** evita cualquier acceso directo a `localStorage` desde `renderer/registry.tsx`. Incluye *rollover* cuando se ocultan unidades mayores (p. ej. días ocultos pasan a horas) y nota visible de uso honesto.
- **Inspector contextual y pestaña Página (`components/builder/node-inspector.tsx`, `components/builder/page-settings-panel.tsx`, `components/builder/inspector-controls.tsx`):**
  - **Inspector** con 3 pestañas (*Contenido*, *Estilo*, *Avanzado*) para secciones, columnas, columnas internas, columnas internas hijas y los 20 elementos, incluyendo visibilidad por dispositivo y proporciones de columnas.
  - **Página** con General (nombre, slug, tipo, embudo, estado), SEO, Lienzo (`boxed`/`full` + atajos `960`/`1100`/`1280` + padding), Colores globales, Tipografía global (`body` y `H1–H4`), Bordes y fondo, `style_presets` (aplicar y guardar presets reales en `IndexedDB`), nota de seguimiento y enlace a vista pública.
- **Referencias vivas y creación automática de formularios (`services/builder.ts`):** `loadBuilderReferences` lee `forms`, `appointment_types`, `style_presets` y `popups` reales del tenant. Al insertar o arrastrar `form`, `form_inline` o `form_two_step` se crea automáticamente un formulario vinculado en `localRepositories.forms` (sin tocar `form_ssp` ni `calendar_ssp`, que enlazan registros existentes).
- **Guardado de borrador ampliado:** `savePageDraft` ahora persiste también `settings`, `name` y `slug` en `draft_content` sin publicar ni tocar snapshots.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B2.4
- Categorías desplegables y buscador en tiempo real dentro de la pestaña **Agregar**.
- Organización del inspector en 3 pestañas compactas (*Contenido*, *Estilo*, *Avanzado*).
- Creación automática de un formulario básico real en `IndexedDB` al agregar `form`, `form_inline` o `form_two_step` desde el catálogo.
- Indicador visual atenuado (`opacity-45`) en el lienzo editable cuando un nodo está oculto en el dispositivo activo, permitiendo seleccionarlo para volver a mostrarlo.
- Aviso de uso honesto en el modo *evergreen* del elemento **Cuenta regresiva**.

---

## Bloque B2.5 — Responsive en cascada y Deshacer/Rehacer (19 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Cascada responsive real en un único documento (`domain/builder/operations.ts` + `schema.ts`):**
  - `escritorio` es la base (`node.props`); `tablet` (`768–1023 px`) sobrescribe a escritorio en `node.responsive.tablet`; `móvil` (`≤ 767 px`) sobrescribe a tablet en `node.responsive.mobile`.
  - `updateNodePropsForDevice` separa automáticamente propiedades visuales/disposición (`RESPONSIVE_PROP_KEYS`) de las propiedades de contenido (`text`, `items`, `blocks`, `src`, `action`, `form_id`, etc.): editar un estilo en móvil o tablet **nunca altera escritorio ni el otro dispositivo**, mientras que el contenido y el orden se comparten en un único documento JSON.
  - Se añadió `responsive?: ResponsiveOverrides` opcional a `ColumnNode` y `InnerColumnNode` (y sus esquemas Zod) para que los ajustes de columna por dispositivo también queden aislados.
  - `clearNodeResponsiveOverride` permite restablecer una sobrescritura puntual o todas las de un dispositivo para volver a heredar del nivel superior.
- **Apilado vertical en móvil configurable (`stack_on_mobile`):** en secciones y columnas internas, las columnas se apilan en 1 columna por defecto en móvil (`stack_on_mobile !== false`) y pueden mantenerse lado a lado desactivando el interruptor en el inspector. Tanto `EditableCanvas` como `PageRenderer` aplican la misma lógica.
- **Deshacer y Rehacer en sesión (`domain/builder/history.ts`):**
  - Pila inmutable en memoria con límite de **50 pasos** (*Propuesta* del Anexo C §13). No sustituye al historial de versiones persistido (B4).
  - Agrupamiento (*coalescing*) de `800 ms` para ediciones consecutivas sobre el mismo campo/nodo (`groupKey`), evitando un paso por tecla al escribir o ajustar valores.
  - Cubre inserción, eliminación, duplicación, movimiento, arrastrar y soltar, cambio de propiedades (incluidas sobrescrituras responsive), visibilidad, proporciones de columnas, configuración de página, nombre/slug y aplicación de presets.
  - Atajos de teclado `Ctrl/Cmd+Z` (Deshacer) y `Ctrl/Cmd+Y` / `Ctrl/Cmd+Shift+Z` (Rehacer), respetando el deshacer nativo cuando el foco está dentro de `<input>`, `<textarea>`, `<select>` o campos editables.
- **Indicadores visuales exclusivos del editor:** barra superior con botones Deshacer/Rehacer, franja discreta sobre el lienzo con dispositivo activo, *breakpoint* y contador de pasos, y cabecera responsive dentro del inspector con lista de campos sobrescritos y botón **Heredar** / **Restablecer**. Todo queda oculto en vista previa y ruta pública.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B2.5
- Límite de 50 pasos en el historial de sesión Deshacer/Rehacer.
- Agrupamiento de cambios seguidos en el mismo campo (`800 ms`).
- Cascada `escritorio -> tablet -> móvil`, *breakpoints* habituales (`≥ 1024 px`, `768–1023 px`, `≤ 767 px`) e interruptor `stack_on_mobile` (activado por defecto).
- Chips de campos sobrescritos en el inspector con restablecimiento individual o completo por dispositivo.


