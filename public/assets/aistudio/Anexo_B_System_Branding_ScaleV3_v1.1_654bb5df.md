# Anexo B — System Branding ScaleV3 de Scale Sales Pro

| Campo | Detalle |
|---|---|
| Documento | Anexo B del Product Blueprint™ (PRD 1.4), campo 15 |
| Versión | 1.1 — borrador para aprobación (logo provisional y tema oscuro confirmados) |
| Fecha | 19 de diciembre de 2026 |
| Fuentes | Documento «Branding: ScaleV3» (Markdown de tokens, confianza alta según su propia ficha) e imagen de referencia «SYSTEM BRAND — Paleta de Colores y Fuentes», generada por ChatGPT Image a partir de ese Markdown |
| Alcance | Aspecto de **la aplicación**: panel, editor y pantallas internas. **No** define el estilo de las páginas que construyen los clientes (sección 9) |
| Prioridad | Si la imagen y los tokens se contradicen, **mandan los tokens**. La imagen es una referencia de composición |

**Convención de orígenes.** *E* = extraído del documento ScaleV3. *P* = propuesta, completada por coherencia con el resto (no viene en la fuente). *Decidido* = lo definió Ivan. *Recomendado* = lo propone este anexo; vale hasta que Ivan indique lo contrario.

---

## 1. Cómo se usa este anexo

- Es la **única fuente visual** del panel de Scale Sales Pro. No se inventan valores fuera de lo definido; si falta uno, se deriva uno coherente y se indica.
- **Reemplaza** los valores base que traía el PRD 1.3 (color primario #2848F0, textos #121111 y #5B5B66, tipografía Poppins). Esos ya no se usan en el panel.
- La imagen de referencia muestra la composición: tablero con barra lateral, tarjetas de métricas, gráfico, lista de embudos, biblioteca con pestañas, modo oscuro, iconografía, espaciado y radios. **No** fija la navegación ni el contenido: sus ítems «Páginas» y «Plantillas», sus cifras y sus textos son ejemplos. Los módulos reales están en el PRD, campo 10.
- Limitación de la fuente: viene de una página de marketing, así que los componentes de la aplicación se conocen por sus tokens y no por pantallas reales. Mejoraría con el HTML de una pantalla de un panel real.

## 2. Identidad

Monocromática y editorial: blancos y grises con negro casi puro como único énfasis, **sin color de marca**. El color aparece solo en estados y gráficos. Botones negros, bordes translúcidos o anillo de 1 px, sombras difusas muy suaves y texto semibold. Incluye tema oscuro completo con superficies grises.

- **Tono:** sobrio, preciso, minimalista, editorial, calmado, profesional, tecnológico y directo.
- **Logo (Decidido por Ivan, 19 de diciembre de 2026):** por ahora no hay logotipo gráfico; se usa solo el nombre en texto, «Scale Sales Pro» (con mayúscula inicial en cada palabra), en negrita y en `text-primary`. **Icono provisional:** un cuadrado negro (`accent`) con las letras «SSP» en blanco (`text-inverse`), para la barra lateral, el favicon y la insignia. El diseño final llegará más adelante.
- **Microcopy:** imperativo corto orientado al resultado. En español, verbos de acción de 1 a 4 palabras («Actualizar ahora», «Empieza ahora»).

**No hagas:**
- Introducir un color de marca saturado.
- Usar sombras duras o bordes grises sólidos; se usan bordes translúcidos o el anillo de 1 px.
- Mezclar píldora y radio de 8 px en la misma barra de acciones de la aplicación.
- Usar negro puro (#000000) como superficie en modo oscuro.
- Usar texto de 11 px o menos, o `text-disabled`, para información esencial.
- Usar `warning` oscuro como texto pequeño sobre superficies oscuras.

## 3. Colores

Proporción de uso aproximada: 50 % blancos y grises claros, 35 % negros y textos oscuros, 12 % grises medios, 3 % estados y gráficos. Todos los valores son *E*, salvo `state-bg`.

| Token | Claro | Oscuro | Rol y uso |
|---|---|---|---|
| `surface-canvas` | #FFFFFF | #212121 | Fondo de página y lienzo |
| `surface-panel` | #F3F3F3 | #282828 | Paneles y tarjetas secundarias |
| `surface-header` | #F9F9F9 | #282828 | Encabezado de trabajo |
| `surface-elevated` | #FFFFFF | #303030 | Menús, diálogos, tarjetas flotantes |
| `surface-inset` | #0D0D0D17 | #FFFFFF12 | Campos, buscadores, chips |
| `sidebar-bg` | #F3F3F3 | #181818 | Barra lateral |
| `text-primary` | #0D0D0D | #EDEDED | Títulos, cuerpo, enlaces |
| `text-secondary` | #5D5D5D | #AFAFAF | Descripciones |
| `text-muted` | #5D5D5D | #9F9F9F | Metadatos |
| `text-disabled` | #8F8F8F | #5D5D5D | Controles inactivos |
| `text-inverse` | #FFFFFF | #0D0D0D | Texto sobre `accent` y elementos seleccionados |
| `border-subtle` | #0D0D0D13 | #FFFFFF0F | Divisores y anillos de superficie |
| `border-default` | #0D0D0D26 | #FFFFFF1F | Campos y contenedores |
| `border-strong` | #0D0D0D3C | #FFFFFF33 | Énfasis y hover de campos |
| `state-hover` | #0D0D0D17 | #FFFFFF12 | Hover de ítems y botones |
| `state-pressed` | #0D0D0D22 | #FFFFFF1C | Presionado |
| `state-active` | #0D0D0D1D | #FFFFFF17 | Ítem activo del menú |
| `accent` | #181818 | #F3F3F3 | Botón primario y selección (texto: `text-inverse`) |
| `focus-ring` | #0D0D0D29 | #FFFFFF38 | Anillo de foco de 2 px |
| `tooltip` | #303030 | #FFFFFF | Tooltips (texto #EDEDED / #0D0D0D) |
| `info` | #0169CC | #66B5FF | Información y enlaces informativos |
| `success` | #00692A | #04B84C | Éxito |
| `warning` | #923B0F | #E25507 | Aviso |
| `danger` | #911E1B | #FA423E | Error y acciones destructivas |
| `delta-pos` / `delta-neg` | #15803D / #CC2121 | #22C55E / #F87171 | Variaciones en métricas |
| `state-bg` (*P*) | color del estado al 10–12 % | color del estado al 12–16 % | Fondo suave de cada estado; el texto lleva el color del estado |

La paleta de la imagen coincide con estos tokens: Blanco #FFFFFF, Gris claro #F3F3F3, Gris medio #5D5D5D, Negro #0D0D0D, Azul #0169CC, Verde #00692A, Naranja #923B0F y Rojo #911E1B.

**Gráficos (claro / oscuro):** #0D0D0D / #EDEDED · #B45309 / #D97706 · #0D9488 · #6D28D9 / #8B5CF6 · #DB3D6D / #D55181 · #2A78D6 / #3987E5. Serie anterior: #9A9A9A / #767676. La línea principal del dashboard es negra (blanca en oscuro) con un relleno muy suave debajo (*P*).

### 3.1 Uso de los colores en Scale Sales Pro (*Recomendado*)

| Dónde | Color |
|---|---|
| Selección de **elemento** en el editor (ribbon, borde) | `info` (azul) |
| Selección de **sección** en el editor | `warning` (naranja) |
| Embudo o página «Activo» o «Publicado» | Píldora `success` con `state-bg` |
| «Borrador» | Píldora gris: `surface-inset` con `text-secondary` |
| Error, fallo de pago, acción destructiva | `danger` |
| Aviso de tope de contactos al 80 % | `warning`; al 100 %, `danger` |
| Insignia de plan | FREE gris; STARTER con borde `border-strong`; PRO con `accent` y `text-inverse` |
| Variaciones en métricas | `delta-pos` y `delta-neg` |
| Estados del CRM (nuevo, contactado, calificado, cita agendada, no asistió, ganado, perdido) | Etiqueta gris con un punto de color: nuevo `info`, contactado gris, calificado `info`, cita agendada `success`, no asistió `warning`, ganado `success`, perdido `danger` (cierra el pendiente de colores del CRM del PRD) |

Los colores azul y naranja del editor son **solo del entorno de edición**: no pasan a la página publicada.

## 4. Tipografía

| Tema | Definición |
|---|---|
| Pila (*E*) | `-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif` |
| Fuente web (*Recomendado*) | **Inter**, con la pila anterior como respaldo. La imagen muestra «Inter / Geist»; Geist queda como alternativa |
| Monoespaciada (*E*) | `ui-monospace, SF Mono, Menlo`; alternativas JetBrains Mono y Geist Mono |
| Pesos | 400, 500, 600 (predominante) y 700 |

| Uso | Peso | Tamaño / interlineado | Origen |
|---|---|---|---|
| Títulos de bienvenida | 600 (700 permitido) | 36–64 px / 1.05–1.08 | E |
| Título de página | 600 | 24–28 px / 1.2 | P |
| Título de sección y tarjeta | 600 | 18–20 px / 1.3 | E (18) |
| Cuerpo | 400–500 | 15 px / 1.5 | E |
| Controles y tablas | 500 | 14 px / 1.4 | E |
| Ayudas y etiquetas | 500–600 | 12–13 px / 1.4 | E |

La imagen simplifica la escala (H1 36/700, H2 28/600, H3 20/600, texto 16/400, pequeño 14/400). Para el panel valen los tamaños de la tabla anterior: el cuerpo es de 15 px, no de 16.

## 5. Medidas

| Medida | Valor | Origen |
|---|---|---|
| Unidad base y escala | 4 px: 0, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 128 | E |
| Márgenes de página (lateral / superior / inferior) | 16 / 20 / 24 px | E |
| Huecos (sección / pila / campos / página) | 12 / 20 / 8 / 24 px | E |
| Alturas de control | 32, 36, 40, 44 px; encabezado 48 px; acciones de encabezado 32 px; CTA de marketing 48 y 56 px | E |
| Barra lateral | 256 px | E |
| Contenedor | 1280 px (lectura 860 y 980 px) | E |
| Puntos de quiebre del panel | 360, 390, 560, 640, 1024 px (640 y 1024 de confianza media) | E |
| Radios | control 8 · tarjeta 12 · panel y modal 16 · compositor 24 · ítem de menú 18 · menú 22 · píldora 9999 px. La imagen añade 4 px para chips pequeños (*P*) | E |
| Bordes | 1 px; los contenedores usan anillo `0 0 0 1px` con `border-subtle` en lugar de borde | E |
| Sombras | elevada `0 24px 70px #00000017` (oscuro `#00000073`) · tarjeta `0 10px 26px rgba(15,16,22,0.05)` · tarjeta doble `0 1px 2px rgba(15,16,22,0.04), 0 14px 36px rgba(15,16,22,0.06)` · hover `0 10px 26px rgba(15,16,22,0.12)` · foco `0 0 0 2px` con `focus-ring` | E |
| Movimiento | 0.12 s rápida, 0.2 s estándar, 0.3 s base; curva `cubic-bezier(0.45, 0.05, 0.35, 1)`; salida `cubic-bezier(0.23, 1, 0.32, 1)`; diálogo 0.24 s, menú 0.14 s, cajón 0.21 s, tooltip 0.12 s, toast 0.35 s | E |
| Densidad | Equilibrada en la aplicación | E |

Los puntos de quiebre de arriba son los del **panel**. Los del constructor para las páginas del cliente (1024 y 768 px) son otros y están en el Anexo C.

## 6. Componentes

Los colores remiten a la sección 3 y las medidas a la sección 5.

### 6.1 Botones

| Botón | Fondo | Texto | Hover | Presionado |
|---|---|---|---|---|
| Primario | `accent` | `text-inverse` | Mezcla 90 % `accent` + 10 % `text-inverse` | `state-pressed` |
| Secundario / fantasma | Transparente, con anillo de 1 px | `text-primary` | `state-hover` | `state-pressed` |
| Seleccionado | `text-primary` | `text-inverse` | — | — |
| Texto con flecha (*P*) | Transparente | `text-primary`, subrayado | `state-hover` | — |

Texto de 13 a 15 px, peso 600, radio de 8 px en la aplicación y transición de 0.2 a 0.3 s. **Estados:** hover, presionado, activo y foco (*E*). Deshabilitado (*P*): texto `text-disabled`, fondo `surface-inset`, sin hover. Carga (*P*): indicador de 16 px conservando el ancho del botón.

### 6.2 Campos y formularios

Borde `border-default` (hover `border-strong`), radio 8 px, altura 40 px, foco con anillo de 2 px. Buscadores, números, casillas, interruptores y selector de fecha con fondo `surface-inset` y acento en el estado activo (*E*). Error de campo (*P*): borde y mensaje de 12 px en `danger`.

### 6.3 Tarjetas, paneles y métricas

- `surface-elevated`, radio de 12 a 24 px, anillo de 1 px o sombra de tarjeta; encabezado con relleno 20×16 px, borde inferior #ECEEF1 y título de 18 px peso 600 (*E*).
- **Tarjeta de métrica** (*P*, a partir de la imagen): icono de línea, etiqueta en `text-secondary`, valor grande en `text-primary` y variación en `delta-pos` o `delta-neg`.
- **Lista de elementos** (*P*): miniatura redondeada, título en peso 600, subtítulo en `text-secondary` (por ejemplo, «Con 156 leads») y píldora de estado a la derecha.
- **Tarjeta de actualización de plan** (*P*): al pie de la barra lateral, con título, una línea de texto y un botón primario «Actualizar ahora». Se muestra en FREE y STARTER.

### 6.4 Navegación

- Barra lateral de 256 px con `sidebar-bg`. Ítems con hover `state-hover` y activo `state-active`; búsqueda con fondo `state-active` (*E*).
- Encabezado de 48 px con `surface-header`, con buscador, notificaciones y menú de usuario (*E*, composición de la imagen).
- Menús con ítem de radio 18 px y marco interior de 4 px (*E*).
- Pestañas (*P*, de la imagen): texto con subrayado fino en la pestaña activa, como en la biblioteca (Plantillas, Bloques, Pop-ups, Favoritos).
- **Ítems de la barra lateral** (*Recomendado*, según el PRD, campo 10): Dashboard, Tarjeta virtual, Embudos, Biblioteca, Formularios, Calendario, CRM, Analítica, Integraciones y Configuración (dominios y facturación), más Ayuda. Super Admin va en un panel separado.

### 6.5 Listas, tablas y paneles de datos

Columna de selección de 40 px, de arrastre de 32 px, alternancia de árbol de 24 px y separación de 4 px; zona de carga con borde discontinuo; deslizador con pulgar de 2×16 px; toast con entrada de 0.35 s (*E*). Aspecto de filas (*P*): encabezado de 12 px peso 600 en `text-secondary`, filas de 44 px con borde inferior `border-subtle` y hover `state-hover`.

### 6.6 Tablero Kanban del CRM (*P*)

Columnas con fondo `surface-panel` y radio 16; tarjetas con `surface-elevated`, radio 12 y anillo de 1 px; cabecera de columna con nombre, conteo y el punto de color del estado (sección 3.1). Mientras se arrastra, la tarjeta usa la sombra de hover y el destino se marca con un anillo `border-strong`.

### 6.7 Editor visual (*P*)

Barra superior de 48 px en `surface-header`; paneles laterales en `surface-panel`; zona del lienzo en gris `surface-panel` con la página sobre fondo propio de la página; ribbons con `info` (elemento) y `warning` (sección); línea guía de arrastre en `info`. Los botones de la barra superior son de 32 px de alto y usan el mismo radio de 8 px, sin mezclar píldoras.

### 6.8 Modales, menús y avisos (*P*)

Modales con radio 16 y sombra elevada; confirmaciones destructivas con botón en `danger`; toasts con la entrada de 0.35 s, arriba o abajo a la derecha; tooltips con el token `tooltip` y 0.12 s.

### 6.9 Iconos

Lucide de 16 px en controles y de 20 px en acciones destacadas, trazo de 1.5 px y color heredado del texto (*P*). La imagen muestra iconos de línea de ese estilo: inicio, gráfico de barras, usuarios, ajustes, correo, reproducir, calendario, estrella, carrito, corazón, campana, búsqueda, verificación, cerrar, información, ayuda, enlace, enlace externo, descarga y papelera.

## 7. Modo claro y oscuro

- Ambos temas se entregan completos en el lanzamiento (**Decidido por Ivan**: el tema es el System Branding completo, en claro y oscuro). Los valores oscuros están en la sección 3 y en los tokens de la sección 10.
- El tema se elige en el menú de usuario: Claro, Oscuro o Sistema (*P*). La preferencia se guarda en el navegador en la Fase A (preferencias de interfaz, Anexo A, sección 1); en la Fase B puede pasar al perfil.
- Nada de negro puro en oscuro. Las superficies suben de #181818 (barra lateral) a #303030 (elevado).
- Sombras más densas en oscuro (`#00000073`) y bordes translúcidos blancos.

## 8. Accesibilidad

Relaciones de contraste de la fuente, recalculadas para este anexo con la fórmula de contraste de WCAG:

| Combinación | Ratio | AA texto normal | Ajuste |
|---|---|---|---|
| `text-primary` sobre `surface-canvas` (claro) | 19.44:1 | Sí | — |
| `text-secondary` sobre `surface-canvas` (claro) | 6.58:1 | Sí | — |
| `text-inverse` sobre `accent` (claro) | 17.76:1 | Sí | — |
| `text-primary` sobre `surface-canvas` (oscuro) | 13.75:1 | Sí | — |
| `text-secondary` sobre `surface-canvas` (oscuro) | 7.34:1 | Sí | — |
| `info` / `success` / `danger` sobre `surface-canvas` (claro) | 5.39 / 6.88 / 8.73:1 | Sí | — |
| `success` sobre `surface-canvas` (oscuro) | 6.11:1 | Sí | — |
| `danger` sobre `surface-canvas` (oscuro) | 4.53:1 | Sí | Margen justo; evitar tamaños menores de 14 px |
| `warning` (#E25507) sobre `surface-canvas` (oscuro) | 4.25:1 | **No** | Para texto, usar ~#F06A1E (5.2:1) o solo iconos y rellenos |
| `text-disabled` (#8F8F8F) sobre `surface-canvas` (claro) | 3.23:1 | **No** | Solo controles deshabilitados; nunca para lectura |

Reglas (*Recomendado*): el foco siempre es visible (anillo de 2 px); el estado nunca se comunica solo con color (la píldora lleva texto); el texto esencial no baja de 12 px; los controles táctiles del panel no bajan de 32 px de alto.

## 9. El panel y las páginas del cliente

- **El panel** (incluidos el editor y el Super Admin) usa este anexo.
- **Las páginas que construyen los clientes** (embudos, formularios públicos, calendario de reserva, tarjeta virtual) se personalizan de forma independiente: colores, tipografías, fondos, botones, bordes y espaciados. No se les impone el branding del panel (Anexo C, sección 19.4).
- **Valores iniciales de una página nueva** (*Recomendado*, para el estilo global por defecto, `style_presets`): fondo #FFFFFF, texto #0D0D0D, texto secundario #5D5D5D, botón principal #181818 con texto blanco, tipografía Inter y radio de 8 px. El cliente puede cambiarlos. La referencia de marketing de la fuente (botones en píldora, CTA de 48 y 56 px, tinta #0B0C10, texto #1F2328, secundario #5F636D, bordes #E3E4E9) puede usarse como un segundo estilo predefinido (*P*).
- **Sello de la tarjeta** («Crea la tuya gratis con Scale Sales Pro»): texto de 12 px en `text-secondary`, sin competir con el contenido del cliente.

## 10. Tokens (CSS)

Variables listas para usar. En el tema oscuro se activa la clase `.dark`. Las dos últimas líneas de cada bloque son derivadas (*P*), para el editor.

```css
:root {
  --surface-canvas: #FFFFFF; --surface-panel: #F3F3F3; --surface-header: #F9F9F9; --surface-elevated: #FFFFFF;
  --surface-inset: #0D0D0D17; --sidebar-bg: #F3F3F3;
  --text-primary: #0D0D0D; --text-secondary: #5D5D5D; --text-muted: #5D5D5D; --text-disabled: #8F8F8F; --text-inverse: #FFFFFF;
  --border-subtle: #0D0D0D13; --border-default: #0D0D0D26; --border-strong: #0D0D0D3C;
  --state-hover: #0D0D0D17; --state-pressed: #0D0D0D22; --state-active: #0D0D0D1D;
  --accent: #181818; --focus-ring: #0D0D0D29;
  --info: #0169CC; --success: #00692A; --warning: #923B0F; --danger: #911E1B;
  --delta-pos: #15803D; --delta-neg: #CC2121;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px; --space-6: 24px; --space-8: 32px; --space-10: 40px; --space-12: 48px; --space-16: 64px;
  --radius-chip: 4px; --radius-control: 8px; --radius-card: 12px; --radius-panel: 16px; --radius-composer: 24px; --radius-menu-item: 18px; --radius-pill: 9999px;
  --control-h-xs: 32px; --control-h-sm: 36px; --control-h-md: 40px; --control-h-lg: 44px; --header-h: 48px; --sidebar-w: 256px; --container-max: 1280px;
  --shadow-elevated: 0 24px 70px #00000017; --shadow-card: 0 10px 26px rgba(15,16,22,0.05);
  --ease: cubic-bezier(0.45, 0.05, 0.35, 1); --duration-fast: 0.2s; --duration-base: 0.3s;
  --editor-select-element: var(--info); --editor-select-section: var(--warning);
}
.dark {
  --surface-canvas: #212121; --surface-panel: #282828; --surface-header: #282828; --surface-elevated: #303030;
  --surface-inset: #FFFFFF12; --sidebar-bg: #181818;
  --text-primary: #EDEDED; --text-secondary: #AFAFAF; --text-muted: #9F9F9F; --text-disabled: #5D5D5D; --text-inverse: #0D0D0D;
  --border-subtle: #FFFFFF0F; --border-default: #FFFFFF1F; --border-strong: #FFFFFF33;
  --state-hover: #FFFFFF12; --state-pressed: #FFFFFF1C; --state-active: #FFFFFF17;
  --accent: #F3F3F3; --focus-ring: #FFFFFF38;
  --info: #66B5FF; --success: #04B84C; --warning: #E25507; --danger: #FA423E;
  --delta-pos: #22C55E; --delta-neg: #F87171;
  --shadow-elevated: 0 24px 70px #00000073;
}
```

Los tokens se conectan al tema de Tailwind CSS del stack (verificar la sintaxis de la versión instalada) para que las clases usen estas variables y el cambio de tema sea solo la clase `.dark`.

## 11. Cómo se aplica por pantalla (*Propuesta*)

| Pantalla | Aplicación |
|---|---|
| Dashboard | Fila de cuatro tarjetas de métrica, gráfico de línea negra y lista de embudos recientes con píldoras de estado |
| Embudos | Lista con miniatura, nombre, número de leads y píldora; botón primario «Crear embudo» |
| Constructor | Sección 6.7 |
| Biblioteca | Pestañas con subrayado; cuadrícula de tarjetas con miniatura y nombre debajo |
| Formularios y Calendario | Campos de 40 px, tablas de filas de 44 px, píldoras de estado |
| CRM | Lista y tablero (6.6); ficha del contacto con línea de tiempo en tarjetas con anillo de 1 px |
| Analítica | Paleta de gráficos de la sección 3, sin color de marca |
| Planes y facturación | Tres tarjetas FREE, STARTER y PRO; PRO con `accent` como énfasis; límites con barras de progreso en negro y avisos de tope en `warning` y `danger` |
| Registro y onboarding | Tarjeta centrada de `surface-elevated` sobre `surface-panel`, botón primario y título de bienvenida de 36 px |
| Super Admin | Mismo sistema, con tablas densas y métricas MRR, ARR, altas y churn |

## 12. Diferencias resueltas

| Tema | Valor anterior o de la imagen | Valor que vale |
|---|---|---|
| Color primario | #2848F0 (PRD 1.3) | No hay color de marca; el acento es `accent` #181818 |
| Texto principal y secundario | #121111 y #5B5B66 (PRD 1.3) | #0D0D0D y #5D5D5D |
| Botón oscuro | #1C1C1C (PRD 1.3) | `accent` #181818 |
| Tipografía | Poppins y Inter (PRD 1.3) | Inter (respaldo: fuente del sistema) |
| Colores de estado | #1E8E5A, #D98A00, #D93025 (PRD 1.3) | `success`, `warning`, `danger` de la sección 3 |
| Cuerpo de texto | 16 px (imagen) | 15 px (tokens) |
| Radio de 4 px | Solo en la imagen | Se admite en chips pequeños (*P*) |
| Navegación de la barra lateral | «Páginas» y «Plantillas» (imagen) | Módulos del PRD, campo 10 |

## 13. Pendientes

| # | Pendiente |
|---|---|
| 1 | Logotipo gráfico e icono final (provisionales: nombre en texto e icono «SSP» blanco sobre cuadrado negro) |
| 2 | Eslogan. La imagen propone «Construye. Convierte. Escala.» y «Tu aliado estratégico para vender más.» (salidas de ChatGPT Image, no decididas por Ivan) |
| 3 | Resuelto el 19 de diciembre de 2026: el tema oscuro sale en el lanzamiento |
| 4 | Alcance móvil del panel (el panel se diseña para escritorio; adaptación a pantallas pequeñas por definir) |
| 5 | HTML de una pantalla de un panel real, para verificar los componentes que hoy son *P* |
| 6 | Cargar Inter como fuente web o usar solo la fuente del sistema |

## 14. Instrucción para Google AI Studio

```
Aplica el Anexo B (System Branding ScaleV3) a todo el panel de Scale Sales Pro, incluido el editor visual y el Super Admin. Usa únicamente los tokens del Anexo B como variables CSS y conéctalos al tema de Tailwind. No introduzcas un color de marca ni valores que no estén definidos; si falta uno, deriva uno coherente y dime cuál. Respeta la lista "No hagas". Entrega tema claro y oscuro desde B0. La imagen de referencia adjunta muestra la composición, pero si contradice los tokens mandan los tokens, y sus ítems de navegación y cifras son solo ejemplos. Las páginas que construye el cliente NO usan este branding: tienen su propio estilo configurable.
```
