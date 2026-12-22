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

## Bloque B3 — Biblioteca, Editor de Pop-ups y Plantillas de Embudo (19 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Repositorios formales de Biblioteca (`repositories/interfaces.ts` + `repositories/local.ts`):**
  - Se añadieron `LibraryResourcesRepository`, `LibraryCategoriesRepository` y `LibraryFavoritesRepository` respaldados por `library_resources`, `library_categories` y `library_favorites` (Anexo A §8).
  - Se eliminó el acceso directo `dbGetAll('library_resources')` que existía en `services/builder.ts`.
  - Al eliminar un recurso personal se limpian automáticamente las referencias huérfanas en `library_favorites`.
  - Marcar o desmarcar favoritos guarda **únicamente una referencia** (`user_id`, `resource_id`, único) y nunca duplica el recurso.
- **Semilla bilingüe idempotente (`repositories/library-seed.ts`):**
  - Se ejecuta dentro de `ensureDatabaseSeeded()` verificando un marcador estable (`SYSTEM_LIBRARY_SEED_MARKER_ID`), de modo que los navegadores con datos previos de B0–B2.5 reciben la biblioteca sin borrar datos locales.
  - Incluye en español e inglés (`translation_group_id` enlazado):
    - **12 bloques iniciales**: cabecera, presentación de oferta, bullets, garantía incondicional, antes/después, bonos, sobre el autor, testimonios, preguntas y respuestas, urgencia, CTA de cierre y footer.
    - **5 plantillas de página**: Captura, VSL / Carta, Calificación, Agendamiento y Gracias.
    - **3 plantillas de embudo completo**: Estándar (5 etapas), Coach de ventas B2B y Coach de finanzas empresariales.
    - **2 pop-ups del sistema**: Captura rápida (Formulario SSP) y Oferta por tiempo limitado.
  - Los recursos del sistema usan `is_system: true` y `organization_id: null`; al mostrarse se filtran por el idioma de la cuenta mientras los recursos personales siempre son visibles para su organización.
- **Copia independiente y limpieza de datos operativos (`domain/builder/library.ts`):**
  - Al insertar una plantilla o un bloque, todos los nodos (`section`, `column`, `inner_columns`, `element`) se clonan con IDs nuevos para que editar el lienzo nunca afecte al recurso original.
  - Al guardar una página como plantilla personal o una sección como bloque personal, únicamente se serializa estructura, contenido y estilos visuales (nunca contactos, citas, ventas ni estadísticas).
- **Modal Biblioteca y vista independiente (`components/builder/library-browser.tsx` + `standalone-library-view.tsx`):**
  - Reutiliza `LibraryBrowser` tanto en el panel emergente dentro del constructor (botón **Biblioteca**) como en la ruta lateral **Biblioteca** del panel.
  - Cuatro pestañas (**Plantillas**, **Bloques**, **Pop-ups**, **Favoritos**), búsqueda, filtro de origen (Todos/Sistema/Personales), categorías, vista previa real usando el renderizador compartido `PageRenderer`, confirmación explícita antes de reemplazar el contenido de la página actual y botón **Guardar sección como bloque** en el ribbon de cada sección.
- **Editor reducido de pop-ups y ejecución en vivo (`popup-editor-modal.tsx` + `popup-runtime-modal.tsx`):**
  - Reutiliza el mismo motor del constructor (`EditableCanvas`, `StructureTree`, `NodeInspector`, `@dnd-kit`, Deshacer/Rehacer) en un editor reducido con tamaño (`sm`/`md`/`lg`), fondo, overlay, radio de bordes, cierre con backdrop/Escape y botón de cerrar.
  - **Botón normal** nunca abre pop-ups; únicamente **Botón pop-up** abre su `popup_id` asignado tanto en la vista previa del editor como en `/preview/[funnelSlug]/[pageSlug]`.
  - Se excluye `popup_button` dentro del editor de pop-ups para evitar ventanas anidadas.
- **Asistente de embudo desde plantilla (`create-funnel-modal.tsx` + `services/library.ts`):**
  - Permite elegir una plantilla `funnel_template` y seleccionar con casillas qué páginas incluir, clonando cada página como borrador independiente.
  - Valida los límites reales de `plan_entitlements` (`max_funnels` y `max_pages`) y muestra un acceso directo a **Configuración → Plan** cuando el plan actual (p. ej. FREE) alcanza su tope.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B3
- **Elementos permitidos dentro de un pop-up** (*Propuesta*, Anexo C pendiente #11): todos los elementos del catálogo salvo `popup_button`.
- **Cantidad y nichos iniciales de plantillas de embudo** (*Propuesta*, Anexo C pendiente #3): Estándar (5 etapas), Coach de ventas B2B y Coach de finanzas empresariales en español e inglés.
- **Distinción sistema vs personal** (`is_system`) y **límites por plan para recursos personales de biblioteca** (*Recomendado*, pendiente #13: aún sin tope numérico hasta que se defina en `plan_entitlements`).
- **Tamaños y comportamiento por defecto de pop-ups** (`sm` 420 px / `md` 580 px / `lg` 780 px, cierre por fondo y Escape, botón de cerrar visible).

---

## Bloque B4 — Guardado, Publicación, Versiones y Compartir (20 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Separación estricta entre borrador y snapshot publicado (`repositories/interfaces.ts`, `repositories/local.ts`, `services/publishing.ts`):**
  - Se añadieron los repositorios `pageVersions`, `publishedSnapshots` y `funnelShares` sobre las tablas homónimas del Anexo A (`page_versions`, `published_snapshots`, `funnel_shares`).
  - **Guardar** únicamente persiste `funnel_pages.draft_content` (y crea una versión en `page_versions`); **nunca** publica ni modifica `published_snapshots`.
  - **Publicar** (`publishPageSnapshot`) clona profundamente un `published_snapshot` inmutable, actualiza `funnel_pages.status = 'published'` y `published_snapshot_id`, marca el embudo como `published` si aún estaba en borrador y registra una versión `publish`.
- **Autoguardado y copia local de recuperación (`domain/builder/publishing.ts`, `lib/db/local-storage.ts`, `components/builder/builder-workspace.tsx`):**
  - Al editar se escribe de inmediato una copia de recuperación acotada por página en `localStorage` mediante `localPrefsStore` (ningún componente accede a `localStorage` directamente).
  - El autoguardado al borrador se dispara con *debounce* de **3 segundos** tras dejar de editar (nunca por tecla) y con control de secuencia (`saveSeqRef`) para impedir que un guardado antiguo pise cambios más recientes.
  - Al abrir una página, si existe una copia local más reciente que `page.updated_at`, se muestra un banner con **Recuperar copia** y **Descartar**.
- **Historial de versiones y retención (`components/builder/version-history-modal.tsx`, `domain/builder/publishing.ts`):**
  - Independiente de Deshacer/Rehacer (sesión): conserva `manual`, `autosave`, `publish` y `restore`.
  - **Restaurar** una versión crea una **nueva** versión (`source: 'restore'`, con etiqueta `vN`) y actualiza el borrador sin borrar ni sobrescribir el historial previo.
  - Los autoguardados crean versión como máximo cada **10 minutos** de edición y se compactan al superar **30 versiones** o **30 días**, preservando siempre las versiones `manual` y `publish` (Anexo A §2.6).
- **Validaciones previas no bloqueantes (`components/builder/publish-confirm-modal.tsx`):**
  - Antes de publicar se revisa título SEO vacío, botones sin destino válido, formularios SSP sin enlazar, calendarios SSP sin tipo de cita y botones pop-up apuntando a un pop-up ausente. Todos los avisos permiten corregir o publicar de todos modos.
- **Ruta pública estricta por snapshot (`/app/preview/[funnelSlug]/[pageSlug]/page.tsx`, `services/preview.ts`, `components/builder/public-page-view.tsx`):**
  - Por defecto sirve **únicamente** el último `published_snapshot` (nunca filtra borradores no publicados).
  - Si la página no tiene snapshot publicado, muestra un estado informativo con enlace explícito a `?mode=draft` para previsualizar el borrador en el navegador de prueba.
- **Compartir embudos e importación independiente (`/app/share/[token]/page.tsx`, `components/builder/share-funnel-modal.tsx`, `components/builder/shared-funnel-view.tsx`, `services/funnel-share.ts`):**
  - Permite crear enlaces `ssp_<16hex>` con expiración opcional (sin expiración / 7 / 30 días), copiar URL, abrir vista previa multi-página de solo lectura, activar/desactivar, eliminar y consultar `import_count`.
  - **Importar a mi cuenta** valida sesión activa y límites `max_funnels` / `max_pages` de `plan_entitlements`, clona el embudo (`cloned_from_funnel_id`), páginas con IDs nuevos, definiciones de formularios (sin respuestas) y pop-ups personales, remapea enlaces `specific_page`, desconecta `calendar_ssp`, omite dominios/credenciales/contactos/ventas/tracking e incrementa `import_count`, devolviendo un *checklist* posterior.
- **Corrección de tipos heredada de B3 (`repositories/library-seed.ts`):**
  - Se corrigieron los valores de `FunnelPageType` en `buildFunnelPages` (`'capture'` → `'landing'` y `'booking'` → `'scheduling'`) para alinearlos con `types/database.ts` y el Anexo A.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B4
- **Autoguardado de borrador cada 3 s sin actividad** y **versión `autosave` cada 10 minutos** (*Recomendado*, Anexo C §13).
- **Copia local de recuperación** en `localStorage` con banner Recuperar / Descartar al detectar cambios más recientes (*Recomendado*, Anexo C §13).
- **Política de retención**: conservar `manual` y `publish`; compactar `autosave` excedentes (>30) o antiguos (>30 días) (*Recomendado*, Anexo A §2.6).
- **Distintivo visual «Cambios sin publicar»** cuando el borrador difiere del último snapshot publicado (*Recomendado*, Anexo C §11).
- **Validaciones previas no bloqueantes** antes de publicar (*Propuesta*, Anexo C §14).
- **Ruta pública servida exclusivamente desde `published_snapshot`** con modo `?mode=draft` separado para previsualizar borradores (*Recomendado*, Anexo C §14).
- **Sesión iniciada requerida para importar un embudo compartido** (*Propuesta*, Anexo C §14).
- **Matriz de copia del Anexo A §7** (qué se copia y qué se limpia/desconecta al importar).

---

## Bloque B5 — Gestión de Embudos (20 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Arquitectura de tres subvistas en Embudos (`components/funnels/funnels-view.tsx`, `components/funnels/funnel-detail-view.tsx`):**
  - **Lista de embudos**: miniatura monocromática según Anexo B, nombre, slug, píldora de estado (`Publicado` / `Borrador` / `Archivado`), etiquetas de origen (`Desde plantilla` / `Copia independiente`), métricas reales calculadas desde `tracking_events` (`leads` y `visitas`) y páginas publicadas/totales, cuotas reales del plan (`max_funnels`, `max_pages`), buscador, filtros por estado y botón primario **Crear embudo** (**Desde plantilla** B3 / **Desde cero** B5).
  - **Detalle de embudo**: cabecera editable, métricas KPI del embudo, secuencia activa de navegación (`next_page`), acción **Publicar todo** (reutiliza `publishPageSnapshot`), botón **Compartir** (reutiliza `ShareFunnelModal`), duplicar, archivar/restaurar y eliminar con confirmación.
  - **Constructor visual (B2–B4)**: se reutiliza íntegramente `BuilderWorkspace` añadiendo una barra superior de navegación rápida entre las etapas del embudo y botón para volver al detalle.
- **Orden y gestión de páginas (`domain/funnels.ts`, `services/funnels.ts`, `components/funnels/page-form-modal.tsx`):**
  - Soporta crear, editar (`name`, `page_type`, `slug` único dentro del embudo), duplicar (clona JSON con IDs nuevos y lo ubica justo después del original), eliminar con limpieza en cascada y reordenar tanto por **arrastrar y soltar** (`@dnd-kit/core`) como con flechas **Subir / Bajar** accesibles.
  - Los tipos de página respetan el enum del Anexo A §7 (`landing`, `vsl`, `qualification`, `scheduling`, `thank_you`, `custom`).
- **Limpieza en cascada y cuotas (`repositories/interfaces.ts`, `repositories/local.ts`):**
  - Se añadió `delete` a `PublishedSnapshotsRepository`. Al eliminar una página o un embudo se limpian también sus `page_versions`, `published_snapshots`, `funnel_shares` y copias locales de recuperación.
  - Crear embudo, crear página, duplicar embudo y duplicar página validan `max_funnels` y `max_pages` contra `plan_entitlements`, ofreciendo acceso directo a **Configuración → Plan** al alcanzar el tope.
- **Navegación `next_page` estricta (`components/builder/public-page-view.tsx`):**
  - El botón `next_page` avanza según el campo `position` actualizado desde B5 y se detiene al llegar a la última etapa (en vez de volver en bucle a la página inicial).
- **Duplicación de embudo independiente (`services/funnels.ts`):**
  - Clona el embudo (`cloned_from_funnel_id`) y todas sus páginas con IDs nuevos, remapeando enlaces `specific_page` sin copiar contactos, métricas, snapshots publicados ni enlaces compartidos (Anexo A §7).

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B5
- **Creación desde cero con opción de incluir página inicial de Captura** (no obligatoria la plantilla de 5 etapas, PRD §11 / Anexo A §7).
- **Doble control para reordenar páginas**: arrastrar y soltar (`@dnd-kit/core`) + botones Subir/Bajar para accesibilidad y teclado.
- **Acción «Publicar todo»** en el detalle de embudo que reutiliza `publishPageSnapshot` página por página.
- **Métricas por embudo calculadas en vivo desde `tracking_events`** (`page_view` por sesión/visitante y contactos únicos asociados al `funnel_id`).
- **Dominios propios pospuestos a bloques de Integraciones/Configuración (B12/B13)** con nota informativa contextual en el detalle del embudo.

---

## Bloque B6 — Tarjeta virtual (20 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Modelo y helpers puros (`domain/virtual-card.ts`, `services/virtual-card.ts`):**
  - Implementa las tablas `virtual_cards` y `card_links` (Anexo A §6) con soporte completo para los **11 tipos de bloque**: `link`, `funnel`, `whatsapp`, `cta`, `social`, `web`, `email`, `phone`, `video`, `promo_text` y `separator`.
  - **Slug globalmente único**: `generateGlobalUniqueCardSlug` valida contra todas las tarjetas almacenadas en `virtual_cards` (no solo de la organización) y resuelve colisiones con sufijo numérico (`-2`, `-3`, ...).
  - **Sello obligatorio en plan FREE**: `enforceCardBadgeRule` y `canRemoveCardBadge` leen `can_remove_card_badge` desde `plan_entitlements` (tanto en el editor como en `/card/[slug]`). En FREE el sello «Crea la tuya gratis con Scale Sales Pro» queda bloqueado y visible; al subir de plan se habilita la opción para ocultarlo.
  - **Métricas reales en vivo**: `computeCardMetrics` calcula vistas (`card_viewed`), clics totales y clics por bloque (`card_link_clicked` + `element_id`) directamente desde `tracking_events`.
- **Renderizador compartido y tema aislado (`components/virtual-card/card-renderer.tsx`):**
  - Renderizador móvil-first reutilizado tanto en la vista previa del editor (`interactive={false}`) como en la ruta pública `/card/[slug]` (`interactive={true}`).
  - Aplica el tema propio de la tarjeta (`background`, `surface`, `text`, `text_secondary`, `button_bg`, `button_text`, `button_radius`, `button_style`, `font_family`, `align`, `spacing`) totalmente aislado del tema del panel (Anexo B).
  - Soporta colores individuales por bloque (`config.button_bg` / `config.button_text`), enlaces a embudos SSP (`/preview/[funnelSlug]/[firstPageSlug]`), WhatsApp con mensaje prellenado (`wa.me`), `mailto:`, `tel:` y vídeos embebidos seguros (YouTube, Vimeo, Wistia, Panda).
- **Editor del panel (`components/virtual-card/virtual-card-editor.tsx`):**
  - Integrado en `AppShell` bajo la ruta `virtual_card` con cabecera de métricas, estado (`Publicada` / `Borrador`), copiar enlace, `Ver borrador`, `Ver pública`, `Guardar` y `Publicar / Pasar a borrador`.
  - 4 pestañas (**Perfil**, **Bloques**, **Estilo**, **QR y SEO**) junto a un marco móvil fijo con vista previa en vivo (`max-w-[375px]`).
  - Reordenamiento de bloques por **arrastrar y soltar** (`@dnd-kit/core`) + flechas Subir/Bajar accesibles, visibilidad individual, duplicación, eliminación con `ConfirmDialog` y edición inline expandible.
- **Ruta pública `/card/[slug]` (`app/card/[slug]/page.tsx`, `components/virtual-card/public-card-view.tsx`):**
  - Página pública sin barra lateral que resuelve por slug global. Si la tarjeta está en borrador, bloquea la vista pública y ofrece enlace `?mode=draft` para previsualización del creador.
  - Registra `card_viewed` una sola vez (con guardia `useRef` para evitar duplicados en StrictMode) y `card_link_clicked` al pulsar cada bloque, excluyendo las vistas de borrador (`?mode=draft`) para no ensuciar métricas.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B6
- **Código QR 100 % local (offline)** generado como PNG data URL mediante `qrcode` (sin depender de servicios externos) con descarga directa `qr-{slug}.png`.
- **Subida local de imágenes (avatar, portada, OpenGraph)** validando formato (`png`/`jpeg`/`webp`/`gif`) y peso máximo (1,5 MB) guardadas como data URL en Fase A; en Fase B se sustituye por Supabase Storage.
- **4 estilos rápidos (presets)** curados (`Minimalista claro`, `Grafito oscuro`, `Editorial arena`, `Azul ejecutivo`) además de edición manual de colores, estilo de botón (`solid`/`outline`/`soft`), radio, tipografía, alineación y espaciado.
- **Eventos de tracking del catálogo Anexo A**: `card_viewed` y `card_link_clicked` (sin inventar eventos paralelos).
- **Dominios propios pospuestos a B12/B13** con nota contextual en la pestaña **Perfil**.

---

## Bloque B7 — Formularios y scoring (20 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Modelo y normalización compatible (`domain/forms.ts`, `services/forms.ts`):**
  - Implementa las tablas `forms` y `form_submissions` (Anexo A §9) con los 4 tipos de formulario (`basic`, `inline`, `two_step`, `multi_step`) y 12 tipos de campo (`text`, `email`, `phone`, `textarea`, `number`, `select`, `radio`, `checkbox`, `date`, `country`, `url`, `consent`).
  - `normalizeFormDefinition`, `normalizeScoringRules` y `normalizeOnSubmitConfig` aceptan tanto el formulario semilla (`demoFormId`) como los formularios creados automáticamente desde el constructor visual (`services/builder.ts`).
- **Scoring determinista sin IA (`evaluateFormScore`):**
  - Evalúa reglas `SI [campo] [operador] [valor] → ±[puntos]` con 7 operadores (`equals`, `not_equals`, `contains`, `greater_than`, `less_than`, `is_empty`, `is_not_empty`). Compara contra `qualification_threshold` para decidir la ruta **Si califica** vs **Si no califica**.
- **Cuotas y regla de tope de contactos (`plan_entitlements`, Anexo A §10):**
  - Crear/duplicar formularios valida `max_forms`. Los tipos avanzados (`inline`, `two_step`, `multi_step`), múltiples pasos y lógica condicional se controlan mediante `advanced_forms` (bloqueados en FREE con acceso a **Configuración → Plan**).
  - Al enviar una respuesta nueva (`submitFormResponse`), si la organización ya alcanzó `max_contacts` (**contando archivados**), el contacto se guarda igual con `is_locked_by_plan: true` para no perder ningún lead. Los contactos existentes (coincidencia de `email` sin distinguir mayúsculas) se actualizan y conservan el puntaje más alto.
- **Idempotencia y eventos de tracking (Anexo A):**
  - Cada envío usa `idempotency_key` para evitar duplicados por doble clic.
  - Emite eventos del catálogo oficial: `form_started`, `form_submitted`, `qualification_completed` (cuando scoring está activo) y `contact_created` (solo en altas nuevas).
- **Integración real con el constructor y páginas públicas (`renderer/registry.tsx`, `renderer/page-renderer.tsx`, `services/preview.ts`, `components/builder/public-page-view.tsx`):**
  - Los widgets `form`, `form_inline`, `form_two_step` y `form_ssp` ahora renderizan `<FormRuntime />` directamente (sin iframe) en páginas públicas: en `?mode=draft` operan en `mode="preview"` (sin crear contactos ni ensuciar métricas) y en snapshots publicados operan en `mode="live"`, redirigiendo automáticamente a `next_page` cuando el lead califica y la acción configurada es `next_page`.
- **UI del módulo (`components/forms/*`, `app-shell.tsx`):**
  - `FormsView` (cuotas, búsqueda, filtro por estado, tarjetas, duplicar y eliminar con confirmación).
  - `FormBuilderView` con 5 pestañas (**Campos**, **Scoring y reglas**, **Al enviar**, **Probar** en vivo sin contaminar CRM y **Respuestas** con KPIs, filtro, detalle expandible de atribución/respuestas y exportación CSV protegida contra inyección de fórmulas).

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B7
- **Renderizado nativo del widget `Formulario SSP` sin iframe** (Anexo C §5) para preservar atribución, tracking y navegación del embudo.
- **Modo de prueba seguro (`mode="preview"`)** en la pestaña **Probar** y en vistas `?mode=draft` para validar reglas y scoring sin ensuciar contactos ni métricas reales.
- **Exportación CSV local con protección contra inyección de fórmulas** (`=`, `+`, `-`, `@`) y ocultamiento de correo cuando el contacto está bloqueado por tope del plan (`is_locked_by_plan`).
- **Acción `calendar` preparada como transición hacia B8** con mensaje claro al visitante; la agenda nativa de reservas se conecta en el Bloque B8.

---

## Bloque B8 — Calendario y reservas (20 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Repositorios y modelo del Anexo A §11 (`repositories/interfaces.ts`, `repositories/local.ts`, `domain/calendar.ts`, `services/calendar.ts`):**
  - Se añadieron los repositorios `availabilityRules` (`availability_rules`) y `blockedDates` (`blocked_dates`), sumándose a `appointmentTypes` y `appointments`.
  - **Sin límite `max_appointments_per_month`:** conforme a la decisión #2 del Anexo A, no se impone ningún tope mensual de citas en ningún plan.
- **Cálculo de disponibilidad y zonas horarias sin librerías externas (`domain/calendar.ts`):**
  - Conversión entre la zona horaria del anfitrión y la del invitado mediante `Intl.DateTimeFormat` nativo (sin dependencias adicionales).
  - Generación de bloques disponibles respetando horario semanal activo, aviso mínimo (`min_notice_minutes`), ventana máxima de días (`max_days_ahead`), fechas bloqueadas (`blocked_dates`), citas existentes no canceladas y buffers (`buffer_before_minutes` / `buffer_after_minutes`).
- **Prevención estricta de doble reserva y CRM (`services/calendar.ts`):**
  - `bookAppointment` vuelve a verificar conflictos (`hasAppointmentConflict`) con buffers y fechas bloqueadas justo antes de persistir, aplica `idempotency_key`, y ejecuta *upsert* del contacto por correo electrónico respetando `max_contacts` (`is_locked_by_plan: true` cuando la organización alcanza el tope para no perder ningún lead).
  - Actualiza el contacto a `status: 'appointment_scheduled'` y registra los eventos oficiales del Anexo A: `calendar_viewed`, `appointment_booked`, `appointment_attended` (al marcar `completed`), `appointment_cancelled` (al marcar `canceled`) y `contact_created` (solo en altas nuevas).
- **Integración nativa en embudos y enlace público (`/book/[slug]`, `renderer/registry.tsx`, `services/preview.ts`, `components/calendar/*`):**
  - El widget `Calendario SSP` renderiza `<BookingWidget />` directamente en páginas públicas (sin iframe): en `?mode=draft` opera en `mode="preview"` (sin crear citas ni ensuciar métricas) y en snapshots publicados opera en `mode="live"`.
  - Ruta pública dedicada `/book/[slug]` para compartir enlaces directos de reserva fuera de un embudo.
  - Módulo del panel (`CalendarView`) con KPIs (`Programadas`, `Completadas`, `No asistió`, `Canceladas`) y 4 pestañas (**Citas** con cambios de estado y reagendamiento, **Tipos de cita** con creación/duplicación/edición, **Disponibilidad** semanal + fechas bloqueadas, y **Probar agenda**).

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B8
- **Sincronización real con Google Calendar / Meet / Zoom y recordatorios por correo** pospuestos a B12 (Integraciones) y Fase B (Edge Functions + Resend); en Fase A los proveedores se registran como configuración de cada tipo de cita y la confirmación muestra una nota informativa clara.
- **Formulario previo opcional (`pre_form_id`)** enlazable en cada tipo de cita para reutilizar formularios creados en B7.
- **Reprogramación y cambios de estado sin eliminar historial**, manteniendo consistencia entre el calendario y los eventos de seguimiento.

---

## Bloque B9 — Tracking y atribución (21 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Servicio centralizado e idempotencia (`domain/tracking.ts`, `services/tracking.ts`, `repositories/interfaces.ts`, `repositories/local.ts`):**
  - Se añadió el repositorio `consentRecords` (`consent_records`) completando el bloque §12 del Anexo A junto a `visitors`, `sessions`, `tracking_events` y `attribution`.
  - `localPrefsStore` (`lib/db/local-storage.ts`) almacena únicamente metadatos mínimos por organización (`visitor_id`, puntero de sesión con ventana de inactividad de 30 minutos y decisión de consentimiento). Los eventos, visitantes, sesiones, atribuciones y decisiones viven en IndexedDB.
  - **Regla de deduplicación:** `trackEvent` verifica `(organization_id, idempotency_key)` antes de persistir para evitar duplicados por doble clic, reintentos o React StrictMode.
  - **Regla de planes (PRD #26):** el tracking se registra en **todos** los planes; el plan únicamente controla la visibilidad de datos y funciones avanzadas.
- **Visitantes, sesiones y atribución First-Touch / Last-Touch (`services/tracking.ts`):**
  - `ensureVisitorAndSession` crea o renueva la sesión al expirar 30 minutos de inactividad o al llegar con parámetros UTM de una campaña distinta.
  - `associateVisitorWithContact` enlaza `visitors.contact_id`, propaga `contact_id` hacia eventos anónimos previos del mismo visitante (uniendo el recorrido previo), crea `first` touch **únicamente si no existe** (**nunca se sobrescribe**) y actualiza `last` touch en cada nueva conversión o identificación.
- **Cobertura completa del catálogo de eventos en superficies públicas:**
  - Tarjeta virtual (`services/virtual-card.ts`): `card_viewed`, `card_link_clicked`.
  - Embudos públicos publicados (`components/builder/public-page-view.tsx`, excluyendo `?mode=draft`): `page_viewed`, `funnel_started` (primera etapa), `button_clicked`, `popup_opened`, `countdown_expired`.
  - Formularios (`services/forms.ts`): `form_started`, `form_submitted`, `qualification_completed`, `contact_created` + `attribution_snapshot` real con UTM.
  - Calendario (`services/calendar.ts`): `calendar_viewed`, `appointment_booked`, `appointment_attended`, `appointment_cancelled`, `contact_created`.
- **UI del módulo (`components/tracking/tracking-view.tsx`, `components/tracking/consent-banner.tsx`, `components/shell/app-shell.tsx`):**
  - Se incorporó la ruta lateral **Tracking** con 4 KPIs, generador real de enlaces con UTM y 4 pestañas (**Eventos** con filtros/JSON/CSV protegido contra inyección de fórmulas, **Atribución** por canal y por contacto `first`/`last`, **Customer Journey** cronológico para contactos y visitantes anónimos, y **Consentimiento** con historial auditable).
  - Se agregó `<ConsentBanner />` en las vistas públicas en vivo (tarjeta, embudo publicado y agenda) para registrar decisiones en `consent_records` (`policy_version: 2026-12-v1`).

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B9
- **Consentimiento previo por país pendiente de validación legal (PRD #8):** en Fase A se registra tracking *first-party* esencial sin geolocalización (`country_approx: null`) y se ofrece banner explícito Aceptar/Rechazar auditable en `consent_records`; en Fase B se activará el bloqueo previo configurable por jurisdicción.
- **Retención de referencia (Anexo A §3):** 24 meses para visitantes/sesiones/eventos anónimos sin contacto asociado; la purga automática programada y la ingesta pública en servidor con *rate limiting* se implementan en Fase B.
- **Eventos propuestos del constructor incorporados:** `button_clicked`, `popup_opened` y `countdown_expired` (Anexo A decisión #15).

---

## Bloque B10 — CRM (21 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Ampliación de repositorios (`repositories/interfaces.ts`, `repositories/local.ts`):**
  - Se expusieron los repositorios `contactNotes`, `tags`, `contactTags`, `customFieldDefinitions` y `savedViews` sobre los almacenes ya creados en `lib/db/schema.ts` (§10 del Anexo A).
- **Tope de contactos y protección estricta de datos bloqueados (`domain/crm.ts`, `services/crm.ts`, `components/shell/app-shell.tsx`):**
  - `computeContactLockChanges` y `reconcileOrgContactLocks` reconcilian `is_locked_by_plan` según `max_contacts` (`500` FREE / `5.000` STARTER / `25.000` PRO): **los contactos archivados siguen contando**. Al subir de plan o eliminar un contacto definitivamente se desbloquean automáticamente los leads más antiguos en espera; al bajar de plan se bloquean los más recientes sin borrar nada.
  - Los leads con `is_locked_by_plan = true` **nunca** exponen PII: se excluyen de la tabla de contactos, del buscador global del shell, de la exportación CSV (protegida además contra inyección de fórmulas), de los selectores de modales y de la ficha 360° (`ContactDetailDrawer` devuelve `null`). Solo se muestra un banner con el conteo.
- **Separación comercial vs. tracking y reglas financieras del Anexo A §10 (`domain/crm.ts`, `services/crm.ts`):**
  - El timeline comercial (`contact_events`) permanece separado de los eventos crudos de `tracking_events`; el recorrido completo se muestra dentro de la pestaña **Customer Journey** (PRO `crm_customer_journey`).
  - **Cálculo dinámico de vencimientos:** el estado `overdue` **nunca se guarda** en la base de datos; se calcula al vuelo con `isPaymentOverdue` (`status === 'scheduled' && due_date < hoy`) y `computeSaleFinancials`.
  - **Totales agrupados por moneda sin conversión:** `computeCrmSummary` y `formatCurrencyTotals` presentan *Valor vendido*, *Efectivo cobrado*, *Saldo pendiente*, *Vencido* y *Pipeline abierto* separados por divisa.
  - **Regla 1:1 oportunidad → venta:** `winOpportunity` marca la oportunidad y el contacto como `won`, emite `sale_won` y garantiza **como máximo una sola venta** por `opportunity_id`. Además se soportan ventas directas sin oportunidad (`createDirectSale`) y cancelación sin borrado (`cancelSale`).
- **Control por entitlements (`plan_entitlements`):**
  - `crm_kanban`, `crm_notes_activities_tags` y `crm_opportunities_sales` desde **STARTER**.
  - `crm_payments`, `crm_customer_journey`, `crm_multiple_pipelines`, `crm_custom_fields` y `crm_saved_views` en **PRO**.
- **UI del módulo (`components/crm/*`):**
  - `CrmView` con 5 pestañas (**Contactos**, **Pipeline** Kanban con controles accesibles etapa anterior/siguiente + ganar/perder, **Ventas y pagos** con cuotas desplegables, **Actividades** y **Configuración** de etiquetas, campos personalizados y vistas guardadas).
  - `ContactDetailDrawer` (ficha 360° editable con 4 subpestañas) y `crm-modals.tsx` (contacto manual, oportunidad, venta directa y actividad).

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B10
- **Reportes comerciales avanzados (`crm_reports`) y exportación analítica** se posponen al **Bloque B11 (Analítica)**.
- **Asignación automática de leads y reglas multiusuario (`crm_assignment`)** quedan preparadas en el modelo (`assigned_to`) para integración con equipos en fases posteriores.

---

## Bloque B11 — Analítica (21 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Motor puro y servicio dedicado (`domain/analytics.ts`, `services/analytics.ts`):**
  - Calcula en tiempo real sobre `IndexedDB` (vía `localRepositories`) todas las métricas sin datos simulados ni acceso directo al almacenamiento desde componentes.
  - Filtros globales por **periodo** (`7d`, `30d`, `90d`, `all`) con comparación automática contra el periodo anterior equivalente (excepto en `all`), y filtro opcional por **embudo**.
- **Reglas financieras y de planes (PRD §10, §12, Anexo A §10):**
  - **Tracking registrado en todos los planes:** el plan solo controla la visibilidad de reportes (`crm_reports` y `crm_payments` en **PRO**), de modo que al actualizar de plan aparece todo el historial acumulado.
  - **Totales separados por moneda sin conversión:** *Valor vendido* (ventas no canceladas por `sold_at`), *Efectivo cobrado* (pagos `paid` por `paid_at`), *Saldo pendiente* (cuotas programadas sin pagar) y *Vencido* (cuotas programadas con `due_date < hoy`, calculado dinámicamente).
- **UI con paleta oficial de gráficos ScaleV3 (`components/analytics/analytics-view.tsx`, Anexo B §3):**
  - 5 KPIs ejecutivos con deltas, y 5 pestañas: **Resumen** (`AreaChart` comparativo + embudo de conversión de 7 etapas), **Embudos y páginas** (`BarChart` + tabla por embudo y página incluyendo clics, pop-ups y contadores), **Fuentes y UTM** (conmutador **First-Touch / Last-Touch**), **Tarjeta, formularios y agenda** (CTR por bloque, completación/calificación/puntaje, asistencia/no-show por tipo de cita) y **Reportes CRM (PRO)** (financiero por moneda, pipeline por etapa, métodos de pago, productos, estados de contacto y velocidad de cierre).
  - **Exportación CSV** contextual por pestaña protegida contra inyección de fórmulas (`=`, `+`, `-`, `@`) y sin exponer PII de contactos bloqueados.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B11
- **Retención de vídeo y profundidad de scroll del VSL (PRD ítem #11):** alcance marcado como pendiente para el MVP; se muestra una nota explícita dentro de **Embudos y páginas** sin inventar métricas ni alterar el tracking central.
- **Vistas materializadas / agregación diaria en servidor (`analytics_daily`)** para alto volumen quedan planificadas para Fase B (Supabase).

---

## Bloque B12 — Integraciones y dominios (21 de diciembre de 2026)

### Decisiones técnicas de implementación
- **Repositorios del §13 del Anexo A (`repositories/interfaces.ts`, `repositories/local.ts`):**
  - Se expusieron `customDomains` (con `getByDomain` para unicidad global), `integrations`, `emailTemplates` (sistema + overrides por organización), `emailLog`, `apiKeys` y `outboundWebhooks`.
- **Seguridad estricta sin secretos en cliente (`domain/integrations.ts`, `services/integrations.ts`, `components/integrations/integrations-view.tsx`):**
  - Ningún proveedor solicita ni almacena API keys ni secretos OAuth en el navegador (`integration_secrets` es exclusivamente de servidor en Fase B).
  - En `api_keys` (esquema reservado) jamás se persiste la clave completa: solo metadatos (`last4`, `scopes`, `key_hash` simulado y revocación).
  - En `outbound_webhooks` se valida estrictamente `https://` y se almacenan referencias de secreto (`secret_ref`) para Fase B.
- **Catálogo completo y 4 pestañas:**
  - **Conexiones:** los 13 proveedores del Anexo A §13 (email marketing: GetResponse, ActiveCampaign, Kit, MailerLite, Brevo; calendario/reuniones: Google Calendar, Google Meet, Zoom; píxeles: Meta Pixel, GA4; automatización: Zapier, Make, n8n), con configuración sin secretos, prueba simulada y tarjeta informativa de los 5 proveedores de vídeo embebido por URL.
  - **Dominios propios:** respeta `max_custom_domains` (`0` FREE / `1` STARTER / `5` PRO) y unicidad global, genera registros DNS (`TXT` + `CNAME`) con botón copiar, verificación DNS simulada, reasignación de destino (`card` / `funnel`) y conteo real conectado a `AppShell` (`orgCounts.custom_domains`).
  - **Bandeja de emails:** simulador de **Resend** con registro real en `email_log`, envío de prueba y editor/vista previa en texto plano seguro de `email_templates` (`is_system` vs override por organización).
  - **API y Webhooks:** gestión local sobre el esquema reservado del Anexo A §13.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B12
- **Alcance de Google Calendar, Zoom y Google Meet (PRD #3), hosting de vídeo propio (PRD #4) y lista final de integraciones de lanzamiento (PRD #7):** documentados como pendientes con aviso explícito en la interfaz sin simular llamadas externas ni prometer capacidades no activadas.
- **Activación real en Fase B:** Resend, OAuth de Google/Zoom, DNS real con Vercel, inyección de píxeles en páginas públicas y envío real de webhooks salientes con firma HMAC.

---

## Bloque B13 — Billing (21 de diciembre de 2026)

### Decisiones técnicas de implementación

- **Repositorios del §4 del Anexo A (`repositories/interfaces.ts`, `repositories/local.ts`):**
  - Se expusieron `payments` (pagos de la suscripción SaaS, estrictamente separados de `sale_payments` del CRM) y `webhookEvents` (`server_only`, con consulta `getByProviderEvent(provider, externalEventId)` para respetar la unicidad e idempotencia por `(provider, external_event_id)`).
- **Dominio y servicio (`domain/billing.ts`, `services/billing.ts`):**
  - Soporte de ciclo `month` / `year` y oferta de activación **`activation_3m`** (`USD 20` por 3 meses, luego `USD 29/mes` en `STARTER`), validando `own_sales_only: true` (se bloquea si la suscripción tiene `referred_by_affiliate_id` o ciclo anual).
  - **Checkout Hotmart simulado sin tarjetas ni credenciales:** crea un registro idempotente en `webhook_events` (`PURCHASE_APPROVED`), un pago en `payments`, actualiza `subscriptions` y `organization.plan_id`, y ejecuta **`reconcileOrgContactLocks(organizationId, targetEntitlements)`** para desbloquear automáticamente contactos en espera al subir de plan o bloquear los más recientes excedentes sin eliminarlos al bajar.
  - **Simulador de webhooks Hotmart idempotente:** procesa `PURCHASE_APPROVED`, `SUBSCRIPTION_RENEWED`, `PURCHASE_DELAYED`, `PURCHASE_CANCELED` y `PURCHASE_REFUNDED` (reembolsa el último pago y baja a `FREE` reconciliando bloqueos). Incluye botón para reenviar el último evento y verificar el descarte de duplicados por `(provider, external_event_id)`.
- **UI integrada en Configuración → Plan (`components/billing/billing-panel.tsx`, `components/b0/b0-settings-panel.tsx`):**
  - Resumen de suscripción activa, barras de uso de límites numéricos, conmutador Mensual/Anual, matriz de 3 planes leída desde DB con acciones reales (`Activar oferta USD 20`, `Cambiar a PRO`, `Volver a FREE`), modal de checkout simulado con vista previa de impacto en contactos, diálogo de confirmación de downgrade sin borrado, historial de `payments` con descarga segura de comprobante `.txt` y consola de `webhook_events`.
  - Al cambiar de plan se invocan `refreshSession()` y `onDataChanged()`, actualizando de inmediato toda la aplicación (bloqueos en CRM, sello de tarjeta virtual en `FREE`, reportes `PRO` en Analítica y límite de dominios propios).

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B13

- **Fase B (Hotmart real):** checkout hospedado por Hotmart, verificación criptográfica de webhooks (`hottok` / firma), emisión fiscal real, recordatorios de impago por Resend y conciliación automática del programa de afiliados.

---

## Bloque B14 — Super Admin (21 de diciembre de 2026)

### Decisiones técnicas de implementación

- **Repositorio aislado (`repositories/interfaces.ts`, `repositories/local.ts`):**
  - Se creó `superAdmin: SuperAdminRepository` separado de los repositorios tenant para facilitar el reemplazo en Fase B por RPC/API protegidos exclusivamente en servidor mediante la tabla `platform_admins` (sin ningún interruptor editable en cliente).
  - Para respetar la frontera de privacidad del Anexo A y PRD §10, `listAllContactsMeta()` devuelve únicamente `{ organization_id, is_locked_by_plan }` (conteos sin nombres, emails ni PII).
- **Métricas SaaS y datos demo (`domain/super-admin.ts`, `services/super-admin.ts`):**
  - Cálculos globales separados de las ventas CRM: **MRR**, **ARR**, organizaciones activas/suspendidas, altas (30d), renovaciones (30d), churn (30d), conversión FREE→Pago, cobros de suscripción (6 meses) y distribución por plan.
  - Siembra idempotente de 5 organizaciones demo (`Andes Growth Lab`, `Impulso Consultores`, `Norte Funnel Co.`, `Cumbre Academy`, `Solstice Coaching`) con suscripciones, pagos SaaS y entrada inicial en `audit_log` sin alterar los datos de la organización del usuario.
- **Panel separado y auditoría (`components/super-admin/super-admin-view.tsx`, `components/shell/app-shell.tsx`):**
  - Ruta separada `super_admin` con divisor visual en la barra lateral y aviso explícito de acceso Demo Fase A / autorización de servidor Fase B.
  - 5 pestañas: **Resumen SaaS** (6 KPIs + gráficos `AreaChart` y `BarChart` con tokens `--chart-*`), **Organizaciones** (búsqueda, filtros, suspensión/reactivación, cambio de plan con reconciliación de bloqueos de contactos y registro de soporte excepcional), **Planes y límites** (editor en vivo sobre `plan_entitlements` que refleja cambios en tiempo real sin tocar código), **Suscripciones y pagos** (vista global de `subscriptions`, `payments` y conteo de `webhook_events`) y **Auditoría** (historial inmutable `audit_log` con diff `before`/`after` en texto plano y exportación CSV segura contra fórmulas).
  - Toda acción administrativa exige un motivo escrito (mínimo 5 caracteres) que queda registrado en `audit_log`.

### Elementos marcados como *Recomendado* o *Propuesta* aplicados en B14

- **Fase B (seguridad real):** validación obligatoria de `platform_admins` en servidor/RLS, retención de `audit_log` por 24 meses y modo de soporte excepcional únicamente desde backend.

---

## Bloque B15 — QA y lanzamiento (21 de diciembre de 2026)

### Decisiones y resultados de cierre de Fase A

- **Auditoría estática y de seguridad completada:**
  - `0` fugas de secretos/API keys/Supabase/Firebase, `0` usos de `window.alert`/`window.confirm`/`window.prompt`/`window.open`/`eval`, `0` accesos directos a `localStorage`/`sessionStorage`/`indexedDB` en `components/`, `0` `console.log`/`debug`/`info` residuales.
  - Único `dangerouslySetInnerHTML`: script estático `themeInitScript` en `app/layout.tsx` (sin entrada de usuario).
- **Revisión de textos ES/EN:**
  - Paridad estructural verificada (`~2550` claves en `i18n/es.ts` y `i18n/en.ts`).
  - Se eliminaron 7 notas residuales `"Próximo bloque tras tu aprobación..."` / `"Next block after approval..."` en B2, B3, B4, B5, B6, B7 y B14 para dejar la interfaz limpia y consistente.
- **Documentación de lanzamiento:**
  - Se creó `docs/QA_AND_LAUNCH.md` con la matriz de cobertura `B0–B15`, resultados de QA y el checklist obligatorio para la **Fase B (Supabase + Resend + Hotmart real + Vercel + pruebas de aislamiento de dos organizaciones + E2E Playwright)**.





