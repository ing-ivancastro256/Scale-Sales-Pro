# Anexo C — Especificación del Constructor Visual de Scale Sales Pro

| Campo | Detalle |
|---|---|
| Documento | Anexo C del Product Blueprint™ (PRD 1.3) |
| Versión | 1.3 — borrador para aprobación (incorpora las respuestas de Ivan del 19 de diciembre de 2026 sobre Formulario SSP, Calendario SSP y redes sociales) |
| Fecha | 19 de diciembre de 2026 |
| Fuentes | Documento Maestro R1 (§5), descripción de Ivan del prototipo y sus respuestas del 19 de diciembre de 2026, el análisis previo del prototipo hecho con ChatGPT y el borrador anterior del constructor (también de ChatGPT, llamado entonces «Anexo B»), del que se tomó lo complementario. Si ambos se contradicen, vale este anexo |
| Bloques que cubre | B2 (motor visual), B3 (biblioteca y pop-ups) y B4 (guardado y publicación) |
| Relación con otros documentos | Anexo A (tablas `funnel_pages`, `page_versions`, `published_snapshots`, `library_resources`, `style_presets`); Anexo B (System Branding ScaleV3, aspecto del panel y del editor); PRD campos 6, 10 y 16 |

**Convención de estados.** *Decidido*: lo definió Ivan o figura en el Documento Maestro. *Recomendado*: Ivan delegó la decisión en Claude el 19 de diciembre de 2026; vale hasta que indique lo contrario. *Propuesta*: patrón habitual de constructores como Elementor Pro o Thrive Architect, que **no** está verificado en el prototipo de Ivan; se puede editar. *Pendiente*: falta definirlo. Lo incorporado del borrador anterior se marca *Recomendado* salvo que Ivan o el Documento Maestro ya lo hubieran decidido; lo que contradecía una decisión de Ivan se descartó.

---

## 1. Propósito y alcance

El constructor es un **motor de construcción visual reutilizable**, no un editor de texto dentro de bloques fijos. Se usa primero para las páginas de los embudos y se podrá reutilizar para páginas independientes, sitios y otros recursos. Los pop-ups se diseñan con una versión reducida del mismo motor. La tarjeta virtual **no** usa este motor: tiene su propio editor de bloques.

La experiencia buscada es la de Elementor Pro y Thrive Architect, con referencias de ClickFunnels y Leadpages. Se aprovechan patrones de interacción probados; no se copia código, marcas, logos ni textos. El motor se integra dentro de Scale Sales Pro, no es una aplicación aparte.

### 1.1 Principios obligatorios (Recomendado)

- Es funcional de verdad, no una representación visual simulada: arrastrar, insertar, mover, duplicar y eliminar funcionan.
- Un único motor para páginas, plantillas, bloques y pop-ups. No se crean editores separados.
- Todo elemento tiene propiedades configurables y su cambio se ve al instante en el lienzo.
- Lienzo, navegador de estructura e inspector están siempre sincronizados.
- El contenido se guarda como estructura de datos versionada. El editor y el renderizador público están separados.
- La persistencia está desacoplada de la interfaz (repositorios).

### 1.2 Tipos de documento

| Tipo | Descripción |
|---|---|
| Página de embudo | Página que pertenece a un embudo |
| Página independiente | Página fuera de un embudo. **Fuera del MVP (Decidido por Ivan, 19 de diciembre de 2026):** por ahora solo se crean embudos. Un embudo puede tener hasta cinco páginas (captura, VSL o carta, calificación, agendamiento y gracias) y el usuario elige cuáles incluir al crearlo. Páginas web de otro tipo quedan para más adelante |
| Plantilla de página | Página completa guardada en la biblioteca |
| Plantilla de embudo | Conjunto ordenado de páginas (sección 15) |
| Bloque | Sección guardada en la biblioteca |
| Pop-up | Documento propio que se abre desde un Botón pop-up |

## 2. Vocabulario (términos fijos)

El prototipo mezcla «bloque» con «sección». Desde esta versión se usan estos términos y no otros.

| Término | Significado |
|---|---|
| Página | Documento completo que se edita y se publica |
| Sección | Franja horizontal de la página con 1, 2, 3 o 4 columnas. Define la estructura exterior |
| Columna | División vertical de una sección. Contiene elementos o columnas internas |
| Columnas internas | Una fila de 1 a 4 columnas que se inserta **dentro** de una columna para distribuir contenido |
| Elemento | Pieza de contenido: titular, imagen, botón, formulario, etc. |
| Bloque | **Solo en la biblioteca**: una sección guardada para reutilizarla |
| Plantilla de página | Una página completa guardada en la biblioteca |
| Plantilla de embudo | Un conjunto ordenado de páginas para crear un embudo completo |
| Pop-up | Ventana emergente diseñada en la biblioteca y abierta desde un botón |
| Estilo global | Colores, fuentes y escalas tipográficas reutilizables |

Jerarquía: **página → secciones → columnas → (elementos | columnas internas → columnas → elementos)**. *Propuesta:* las columnas internas se pueden usar un solo nivel (no se anidan unas dentro de otras) para mantener el motor estable.

*Nota:* el borrador anterior llamaba «sección interna» a lo que aquí se llama **columnas internas**; vale el término de este anexo. Las reglas avanzadas de anidamiento son un pendiente futuro; mientras tanto vale la regla de un solo nivel.

## 3. Interfaz del constructor

| Zona | Contenido | Estado |
|---|---|---|
| Barra superior | Deshacer (Ctrl+Z), rehacer (Ctrl+Y), biblioteca, selector de dispositivo (escritorio, tablet, móvil), vista previa, mostrar u ocultar la estructura, **Guardar** (guarda el borrador), **Publicar** (acción separada de Guardar) y estado del documento (Guardado, Cambios pendientes, Guardando, Error al guardar) | Decidido; los nombres de los estados: Recomendado |
| Panel izquierdo | Pestaña **Página** (configuración global), catálogo de elementos y, al seleccionar un elemento, sus propiedades (inspector contextual). Catálogo en categorías desplegables y con buscador (Recomendado) | Decidido |
| Lienzo central | Área de construcción editable en tiempo real | Decidido |
| Panel derecho | Navegador de estructura (árbol de la página), sincronizado con el lienzo. Permite expandir y contraer, muestra nombres comprensibles y localiza elementos fuera de la zona visible; reordenar desde el árbol es Recomendado | Decidido |
| Ribbon de elemento | Barra flotante sobre el elemento: tipo o nombre, asa de arrastre, configuración, duplicar, subir y bajar, eliminar. Referencia visual **azul** (token `info`, Anexo B) | Decidido |
| Ribbon de sección | Igual, con referencia visual **naranja** (token `warning`, Anexo B) para diferenciarlo del de elemento. Al duplicar una sección se duplican también sus columnas y elementos | Decidido |

La cabecera externa de Google AI Studio que aparece en las capturas no forma parte del constructor. El azul (elemento) y el naranja (sección) son solo referencias del entorno de edición: no se trasladan a la página publicada ni son el branding del panel (colores tomados del borrador anterior y asignados a los tokens `info` y `warning` del Anexo B; verificar con el prototipo). Toda copia que se crea al duplicar recibe identificadores nuevos.

## 4. Modelo de documento (JSON versionado)

Cada página se guarda como una **estructura JSON versionada**, nunca como HTML libre. El mismo JSON lo leen el editor y el renderizador público.

```json
{
  "schema_version": 1,
  "settings": {
    "seo": { "title": "", "description": "", "share_image": null },
    "canvas": { "mode": "boxed", "max_width": 1100, "padding": { "top": 0, "right": 0, "bottom": 0, "left": 0 } },
    "background": { "color": "#FFFFFF", "image": null },
    "colors": { "text": "#121111", "primary": "#2848F0" },
    "typography": {
      "body": { "font": "Inter", "size": 16 },
      "h1": { "font": "Poppins", "size": 40 },
      "h2": { "font": "Poppins", "size": 30 },
      "h3": { "font": "Poppins", "size": 22 },
      "h4": { "font": "Poppins", "size": 18 }
    },
    "borders": { "radius": 8 },
    "tracking": {}
  },
  "sections": [
    {
      "id": "sec_1",
      "type": "section",
      "props": { "columns": 1, "padding": { "top": 48, "bottom": 48 } },
      "responsive": {},
      "columns": [
        {
          "id": "col_1",
          "type": "column",
          "props": { "width": 100 },
          "children": [
            {
              "id": "el_1",
              "type": "heading",
              "props": { "text": "Tu titular aquí", "level": 1, "align": "center" },
              "responsive": { "mobile": { "font_size": 28 } }
            },
            {
              "id": "el_2",
              "type": "button",
              "props": { "text": "Quiero empezar", "action": { "type": "next_page" } },
              "responsive": {}
            }
          ]
        }
      ]
    }
  ]
}
```

El ejemplo es ilustrativo: los nombres exactos de los campos los fija B2.1, pero estas reglas son obligatorias.

| Regla | Estado |
|---|---|
| Todo nodo (sección, columna, elemento) tiene un `id` único dentro de la página y un `type` | Recomendado |
| `props` guarda los valores para escritorio; `responsive.tablet` y `responsive.mobile` guardan **solo lo que cambia** respecto al dispositivo anterior | Recomendado |
| Un valor no sobrescrito se hereda (ver sección 12) | Recomendado |
| Los elementos pueden referirse a un estilo global y sobrescribirlo | Decidido |
| `schema_version` en cada documento y funciones de migración entre versiones | Decidido |
| Un tipo de nodo desconocido (de una versión futura o dañado) se muestra como un marcador, nunca rompe la página | Recomendado |
| El renderizador público no incluye código del editor | Recomendado |
| Los identificadores de nodo son estables y únicos; nunca se usa la posición en un arreglo como identificador | Recomendado |
| El documento se valida antes de renderizarse (tipos conocidos, ids únicos, sin referencias rotas). Los tipos TypeScript y los validadores son únicos y centrales | Recomendado |
| El documento visual no guarda contactos, citas, ventas, analítica ni credenciales; solo referencias (por ejemplo, el id de un formulario) | Recomendado |

## 5. Catálogo de elementos

Catálogo de la versión 1. Contiene 8 estructuras y 20 elementos. No hay elemento «subtítulo» (decisión de Ivan): el subtítulo es el titular en nivel H2.

| Grupo | Elementos |
|---|---|
| Estructura | Sección de 1, 2, 3 o 4 columnas (4 variantes); columnas internas de 1, 2, 3 o 4 columnas (4 variantes) |
| Texto | Titular (H1 a H4), párrafo, lista con viñetas, editor de texto |
| Multimedia | Imagen, vídeo, audio, icono |
| Conversión | Botón, botón pop-up |
| Formularios y reservas | Formulario, formulario inline, formulario de dos pasos, **formulario SSP**, **calendario SSP** |
| Otros | Separador, espaciador, cuenta regresiva, preguntas frecuentes, redes sociales |

**Formulario SSP (Decidido por Ivan, 19 de diciembre de 2026):** es un *widget*, no un formulario. Se arrastra al lienzo y, en su inspector, se **elige cuál de los formularios ya creados** en la cuenta se carga (incluidas las encuestas de calificación). La cuenta puede tener muchos formularios; el widget conecta uno y lo muestra dentro de la página, como si se incrustara. No crea nada desde cero y **no carga agendamientos**. *Recomendado:* dibujarlo con el propio componente del formulario y no con un iframe, para conservar la atribución, el tracking y los estilos. **Calendario SSP (Decidido por Ivan):** es el widget que carga los **agendamientos**: se elige un tipo de cita ya creado y se muestra el calendario de reserva dentro de la página. Al reservar se conservan las relaciones con contacto, página, embudo, sesión, visitante y atribución. **Formulario, formulario inline y formulario de dos pasos (Decidido):** son formularios reales que se pueden colocar en cualquier parte del embudo. *Recomendado:* al soltar uno se crea un formulario nuevo de ese tipo en el módulo Formularios y el inspector ofrece «Editar campos», que abre ese módulo; así los campos, las validaciones, las reglas y el scoring tienen una sola fuente de verdad y no se duplican en el constructor.

### Titulares

| Nivel | Nombre | Uso |
|---|---|---|
| H1 | Titular | Principal |
| H2 | Subtitular | |
| H3 | Titular pequeño | |
| H4 | Último nivel | Se usa poco |

No existen H5 ni H6 (Decidido). La tipografía global define H1 a H4. *Recomendado:* avisar, sin bloquear, si una página tiene más de un H1.

## 6. Propiedades de los elementos

Sistema de **propiedades comunes** (las heredan los elementos a los que aplican) y **propiedades específicas** de cada elemento. No se documenta cada elemento por separado más allá de esta tabla.

### 6.1 Propiedades comunes (Decidido, Documento Maestro §5)

| Familia | Propiedades |
|---|---|
| Disposición | Alineación horizontal y vertical, distribución, ancho máximo |
| Espaciado | Margen y padding por lado |
| Tamaño | Ancho y alto |
| Texto | Tipografía y formato de texto |
| Color | Color de texto, colores y fondo |
| Bordes | Bordes y radios |
| Efectos | Sombras |
| Fondo | Color, imagen, posición, ajuste y repetición; *Propuesta:* superposición de color |
| Estados | Normal, hover, focus, active y disabled, en los elementos interactivos (botón, formularios, enlaces) |
| Visibilidad | Visibilidad y comportamiento responsive (mostrar u ocultar por dispositivo) |

### 6.2 Propiedades específicas

Las filas marcadas con * incluyen propiedades que son **Propuesta**; el resto viene del Documento Maestro y de lo descrito por Ivan.

| Elemento | Propiedades específicas |
|---|---|
| Sección | Número de columnas, ancho y ancho máximo, alineación, distribución, fondo e imagen de fondo con su posición, padding, margen, bordes, radio, sombra, visibilidad por dispositivo |
| Columna | Ancho y proporción, alineación horizontal y vertical, padding, espaciado entre elementos, fondo, bordes, radio, sombra, visibilidad por dispositivo |
| Columnas internas | Las de una sección, con las mismas propiedades que una columna |
| Titular | Contenido, nivel (H1 a H4), fuente, tamaño, peso, color, altura de línea, espaciado entre letras, ancho máximo, negrita, cursiva, subrayado, alineación, espaciado |
| Párrafo* | Contenido, fuente, tamaño, color, formato, alineación, interlineado |
| Lista con viñetas* | Ítems (añadir, editar, eliminar y reordenar), tipo de marcador o icono, color del marcador, espaciado, sangría, tipografía y color |
| Editor de texto* | Texto enriquecido: negrita, cursiva, subrayado, tachado, enlaces, listas, alineación y formatos de párrafo; el contenido se guarda en una estructura segura y se sanea (sección 19.3) |
| Imagen | Subir, elegir de los archivos de la cuenta o escribir una URL; reemplazar y quitar; ancho o tamaño original, alineación, ajuste al contenedor, enlace al hacer clic, borde, radio, sombra, disposición; texto alternativo (Recomendado) |
| Vídeo | URL o fuente, controles y reproducción; proveedores YouTube, Vimeo, Wistia, BitTurbo y Panda Video, cada uno con su adaptador (las opciones varían por proveedor); proporción, ancho, alineación, reproducción automática solo cuando el proveedor la permita, imagen de portada si aplica |
| Audio* | Fuente (URL o archivo), título opcional, controles, ancho, alineación |
| Icono* | Icono de una librería (Recomendado: Lucide), tamaño, color, fondo y forma del contenedor, enlace opcional |
| Botón | Texto, subtexto opcional, acción (sección 9), icono antes o después, tamaño y separación del icono, padding vertical y horizontal, tipografía, alineación, colores de texto, fondo y borde, hover, radios, disposición, estados (normal, hover, focus, active y disabled), grosor de borde y sombra |
| Botón pop-up | Los mismos estilos del botón y la selección del pop-up de la biblioteca que abre. El pop-up asociado se puede cambiar sin perder el botón |
| Formulario, formulario inline y formulario de dos pasos | Presentación y estilos, botón de envío y mensaje posterior. «Editar campos» abre el formulario en el módulo Formularios (*Recomendado*, sección 5); el constructor solo controla su presentación y ubicación |
| Formulario SSP | Selector de uno de los formularios ya creados (incluidas las encuestas de calificación) y estilos de presentación. No carga agendamientos |
| Calendario SSP | Selector del tipo de cita ya creado; muestra el calendario de reserva. La disponibilidad y las reglas viven en el módulo Calendario |
| Separador* | Grosor, estilo, color, ancho |
| Espaciador* | Alto, configurable por dispositivo |
| Cuenta regresiva | Ver sección 8 |
| Preguntas frecuentes* | Ítems (añadir, editar, eliminar y reordenar), comportamiento de apertura y cierre (abierto por defecto), icono de expansión, tipografía, colores, bordes, separadores, espaciado |
| Redes sociales* | Dos usos (Decidido por Ivan): **enlaces a los perfiles** del cliente y **botones para compartir**. Redes: Facebook, Instagram, WhatsApp, LinkedIn, X y una **personalizada** (nombre, icono y URL a elección del usuario). Por red: URL del perfil o acción de compartir, orden, estilo y tamaño de iconos, separación, alineación y destino del enlace. Los botones de compartir envían la URL de la página publicada |

**Inspector (Decidido):** es contextual (cambia según el tipo de elemento) y refleja los cambios en tiempo real en el lienzo. *Propuesta:* organizar sus controles en tres pestañas: Contenido, Estilo y Avanzado. **Proporciones de columnas (Recomendado):** se puede ajustar el ancho relativo de las columnas de una sección, por ejemplo 50/50 o 60/40; las proporciones exactas permitidas son un pendiente (9).

## 7. Configuración de página (pestaña «Página»)

| Categoría | Opciones |
|---|---|
| General | Nombre, tipo de página, slug, embudo al que pertenece y estado (borrador, publicado, cambios pendientes de publicación) |
| SEO | Título, descripción e imagen para compartir en redes |
| Lienzo | Modo en caja o ancho completo, presets de ancho y ancho personalizado |
| Colores | Fondo y colores predeterminados |
| Tipografía | Fuentes y tamaños generales (cuerpo y H1 a H4) |
| Bordes | Radio de esquinas y propiedades visuales |
| Fondo | Color o imagen |
| Espaciado | Padding del lienzo |
| Seguimiento | Configuración de tracking y de píxeles. El constructor no tiene un tracking propio: usa el tracking central (sección 17) |
| Publicación | URL pública, estado y versión publicada |

**Herencia (Decidido):** los valores de esta pestaña son globales. Los elementos los heredan y un elemento puede sobrescribirlos (por ejemplo, un titular con otra tipografía). Los **estilos globales reutilizables** (colores, fuentes, escalas tipográficas) evitan configurar cada botón o titular desde cero; se guardan como `style_presets`.

## 8. Cuenta regresiva (Decidido por Ivan, 19 de diciembre de 2026)

Es un elemento con varias opciones.

| Opción | Definición |
|---|---|
| Modo | **Fecha fija** (termina en una fecha y hora) o **desde la llegada del visitante** (por ejemplo, «tienes 30 minutos»; la duración la elige el usuario) |
| Unidades visibles | El usuario elige cuáles mostrar: días, horas, minutos y segundos, en cualquier combinación |
| Al terminar | No pasa nada; redirigir a otra URL; ir a otra página del embudo |
| Unidad oculta (*Propuesta*) | Si se oculta una unidad mayor, su valor pasa a la unidad visible siguiente (por ejemplo, sin días, 2 días se muestran como 48 horas) |
| Reinicio (*Propuesta*) | En modo visitante, el inicio se guarda en el navegador por elemento y embudo. Recargar no lo reinicia; borrar los datos del navegador sí. En la Fase B puede anclarse al `visitor_id` para que sea más difícil de reiniciar |
| Tracking (*Propuesta*) | Evento `countdown_expired` al terminar |
| Zona horaria (*Propuesta*) | En modo fecha fija, el usuario elige la zona horaria de la fecha y la hora de cierre; por defecto, la de la cuenta |
| Texto y estilo (*Propuesta*) | Texto complementario opcional (por ejemplo, «La oferta termina en»), tipografía, tamaño, colores, fondo, bordes, espaciado y alineación |
| Uso honesto (*Recomendado*) | El modo «desde la llegada del visitante» debe usarse con ofertas cuyo plazo de verdad se cumple; no se promueve la urgencia engañosa. Conviene un aviso breve en el panel y revisar con asesoría legal si algún país exige algo más |

## 9. Acciones del botón

| Acción | Estado |
|---|---|
| Ir a la **siguiente página del embudo** (el sistema la propone automáticamente según el orden; el usuario puede cambiarla) | Decidido |
| Ir a una **página específica** del embudo | Decidido |
| Ir a una **URL externa** que escribe el usuario | Decidido |
| Ir a una sección de la misma página (ancla) | Propuesta |
| Abrir una URL externa en pestaña nueva | Propuesta |
| Abrir un **pop-up** | Solo con el elemento **Botón pop-up**; el botón normal no abre pop-ups (Decidido) |
| Teléfono, WhatsApp, correo | Pendiente |
| La acción se configura de forma explícita en cada botón: el sistema propone la siguiente página, pero no la impone | Recomendado |
| Al navegar se conservan los parámetros de atribución (por ejemplo, las UTM) y se registra el clic | Recomendado |

## 10. Arrastrar y soltar y estructura

### 10.1 Cómo se inserta (Decidido, salvo lo marcado)

| Acción | Resultado |
|---|---|
| **Clic** en una sección del catálogo | Se agrega **al final de la página**, debajo de las existentes |
| **Clic** en un elemento del catálogo | Se agrega **al final de la columna seleccionada** |
| Clic en un elemento sin nada seleccionado (*Propuesta*) | Va a la última columna de la última sección; si no hay secciones, se crea antes una sección de una columna |
| **Arrastrar** desde el catálogo | Se elige la posición exacta; se puede soltar arriba o abajo de las secciones existentes |
| Arrastrar para **mover** algo ya colocado | Desde el asa del ribbon o desde el navegador de estructura, con la misma línea guía |

### 10.2 Línea guía antes de soltar

- Mientras se arrastra aparece una **línea de referencia** que se desplaza según la posición del cursor.
- En **secciones**, la línea dice «**Soltar aquí**».
- En **columnas internas y elementos**, dice «**Insertar [nombre del elemento] aquí**» (por ejemplo, «Insertar texto aquí», «Insertar vídeo aquí»).
- Solo al soltar se modifica la página. *Propuesta:* la tecla Esc cancela el arrastre.

### 10.3 Destinos válidos (Propuesta, a partir de «respetando destinos válidos» del Documento Maestro)

| Qué se arrastra | Dónde puede soltarse |
|---|---|
| Sección | Entre secciones, a nivel de página |
| Columnas internas | Dentro de una columna de sección (un solo nivel) |
| Cualquier elemento | Dentro de una columna o de una columna interna |
| Elemento | Nunca fuera de una columna |
| Botón pop-up | No dentro de un pop-up (no se anidan pop-ups) |

### 10.4 Otras acciones

| Acción | Comportamiento | Estado |
|---|---|---|
| Seleccionar | Clic en el lienzo o en el navegador; ambos quedan sincronizados | Decidido |
| Duplicar | La copia se crea **justo debajo** del original | Decidido |
| Mover | Arrastrar o subir y bajar desde el ribbon | Decidido |
| Eliminar | Quita el nodo; se puede deshacer | Decidido (deshacer: Recomendado) |
| Copiar y pegar entre páginas | **No** en esta versión; por ahora solo duplicar | Decidido |

### 10.5 Integridad (Recomendado)

- Al arrastrar se distingue insertar antes, insertar después e insertar dentro de un contenedor. También se pueden mover secciones completas cuando el destino es compatible.
- El motor impide: elementos sin contenedor válido, dos nodos con el mismo id, ciclos en el árbol, arrastres incompatibles y pérdida de propiedades al mover.
- Después de cada operación se actualizan a la vez el lienzo, el navegador de estructura, el inspector y el estado de cambios pendientes.

*Recomendado:* usar una librería de arrastrar y soltar probada y que Google AI Studio justifique su elección; no escribir el motor de arrastre desde cero.

## 11. Estados de guardado y publicación

| Estado | Significado |
|---|---|
| Guardando · Guardado · Cambios pendientes · Error al guardar | Estado de guardado del borrador, visible en la barra superior. **Guardar nunca publica**: Guardar y Publicar son acciones independientes |
| Cambios sin publicar | La página publicada es distinta del borrador (*Propuesta* de indicador) |

## 12. Responsive

| Regla | Estado |
|---|---|
| Tres modos: escritorio, tablet y móvil | Decidido |
| **Tablet es nuevo**: no existe en el prototipo, que solo tiene escritorio y móvil | Decidido |
| Un cambio hecho en un dispositivo **no altera los otros** (por ejemplo, el tamaño de un titular en móvil no cambia el de escritorio) | Decidido |
| Cascada: escritorio es la base; tablet sobrescribe a escritorio; móvil sobrescribe a tablet; lo no sobrescrito se hereda | Propuesta |
| Puntos de corte: escritorio desde 1024 px, tablet de 768 a 1023 px, móvil hasta 767 px (valores habituales, ajustables) | Propuesta |
| En móvil las columnas se apilan en vertical por defecto, con posibilidad de ajustarlo | Propuesta |
| Visibilidad por dispositivo (mostrar u ocultar un elemento) | Decidido (Documento Maestro) |
| Un solo documento para los tres dispositivos (nunca tres copias de la página); cambiar de dispositivo no pierde cambios y el contenido y su orden se conservan | Recomendado |

## 13. Deshacer, guardado y versiones

El prototipo de Ivan tiene **solo guardado manual**. El resto es recomendación.

| Función | Comportamiento | Estado |
|---|---|---|
| Guardar | Botón «Guardar» en la barra superior; guarda el borrador, no lo hace público | Decidido |
| Deshacer y rehacer | Botones y atajos Ctrl+Z y Ctrl+Y; viven durante la sesión de edición y se pierden al cerrar. *Propuesta:* hasta 50 pasos | Decidido (atajos); Propuesta (50 pasos) |
| Qué cubre deshacer | Insertar, eliminar, duplicar, mover, cambiar propiedades, cambiar estructura e insertar bloques. Las operaciones seguidas del mismo tipo (por ejemplo, escribir en un campo) se agrupan en un solo paso | Recomendado |
| Autoguardado | Guardar el borrador tras unos segundos sin actividad (por ejemplo, 3 s, ajustable) y agrupar los cambios; nunca una solicitud por tecla o movimiento | Recomendado |
| Copia local de recuperación | Copia temporal en el navegador ante un cierre inesperado; al volver a abrir se ofrece recuperarla y se sincroniza después | Recomendado |
| Historial de versiones | Se crea una versión al pulsar Guardar, al publicar y, como máximo, una automática cada 10 minutos de edición. Restaurar una versión crea una versión nueva, sin borrar las demás | Recomendado |
| Retención del historial | Según el Anexo A, sección 2.6 (últimas 30 por página; las manuales y de publicación se conservan) | Recomendado |

Deshacer y el historial de versiones son cosas distintas: deshacer revierte acciones recientes de la sesión; el historial recupera una versión guardada, incluso después de cerrar el editor.

## 14. Vista previa, publicación y compartir

| Función | Comportamiento | Estado |
|---|---|---|
| Vista previa | Muestra la página como la verá el visitante, fuera del modo edición, en los tres dispositivos; oculta los paneles, el inspector, los ribbons y los indicadores de selección y de arrastre | Decidido |
| Publicar | Genera o activa la URL pública y guarda un *snapshot* publicado | Decidido |
| Cambios después de publicar | **Quedan como borrador**; la página pública no cambia hasta volver a publicar | Decidido |
| Qué sirve la página pública | Solo el último snapshot publicado, nunca el borrador | Recomendado |
| Dominios propios | Se administran desde Configuración y se asignan a los embudos según el plan | Decidido |
| URL por defecto y reglas de publicación | Pendiente |
| Compartir un embudo | Enlace con vista previa para quien lo recibe; «Importar a mi cuenta» crea una copia independiente (reglas de qué se copia en el Anexo A, sección 7) | Decidido |
| Quien importa necesita una cuenta | Propuesta |

**Antes de publicar (Propuesta)**, avisar sin bloquear: botón sin destino, formulario o calendario sin enlazar, pop-up eliminado, título SEO vacío.

## 15. Biblioteca (Decidido)

Es un **panel emergente dentro del constructor**, con su propia barra lateral, que se abre con el botón «Biblioteca». Tiene cuatro pestañas.

| Pestaña | Contenido y reglas |
|---|---|
| **Plantillas** | Páginas completas, del sistema y personales. Se pueden previsualizar antes de insertar. El usuario puede guardar su página completa como plantilla personal; conserva estructura, contenido, estilos y configuración visual, y **nunca** datos operativos (contactos, citas, ventas, estadísticas). Al insertar una plantilla en una página del embudo, el sistema **pregunta si reemplaza todo el contenido**; solo si confirma, se sustituye. No reemplaza el embudo, solo esa página |
| **Bloques** | Secciones completas guardables desde el lienzo («Guardar sección como bloque»); los personales se pueden editar y administrar. Se insertan **siempre al final** de la página y no modifican nada de lo existente. Bloques iniciales: cabecera, presentación de oferta, bullets, garantía incondicional, antes/después, bonos, sobre el autor, testimonios, preguntas y respuestas, urgencia, CTA de cierre y footer |
| **Pop-ups** | Se pueden crear, editar, guardar y previsualizar. Editor visual reducido con elementos, lienzo, inspector y navegador de estructura. Categorías configurables. Se asocian a un **Botón pop-up**. Solo se abren desde un botón |
| **Favoritos** | Plantillas, bloques y pop-ups marcados como favoritos. Marcar un favorito **no crea una copia**: guarda una referencia al recurso original (`library_favorites`) |

**Regla general:** al insertar un recurso se crea una **copia independiente**; editarla no cambia el original guardado.

**Recursos del sistema y personales (Recomendado):** la biblioteca distingue lo que incluye Scale Sales Pro (`is_system`) de lo que crea el usuario, que pertenece a su organización. El límite de recursos personales por plan es un pendiente (13).

**Editor de pop-ups (Recomendado):** reutiliza el motor del constructor con lienzo propio, panel de elementos compatibles, inspector, configuración visual, vista previa y guardado; no necesita todas las capacidades de una página. Los elementos permitidos dentro de un pop-up son un pendiente (11).

### Plantillas de embudo completo (Decidido por Ivan; flujo Recomendado)

- Al crear un embudo, el usuario puede elegir una **plantilla de embudo** (por ejemplo, para un coach de ventas o un coach de finanzas). Aunque casi todos los embudos tendrán las mismas páginas, cada plantilla las entrega ya armadas.
- El usuario **elige qué páginas incluir** (casillas por página) y el sistema crea el embudo con ellas.
- Si no elige ninguna, parte de la plantilla inicial de cinco etapas: Captura, VSL o carta, Calificación, Agendamiento y Gracias. No es una obligación tener cinco páginas.
- **Pendiente:** nichos y cantidad de plantillas de embudo iniciales (en español e inglés). *Recomendado:* empezar con pocas y buenas.

## 16. Páginas dentro de un embudo

Cada página tiene: nombre editable, tipo (captura, VSL, calificación, agendamiento, gracias, personalizada), posición, estado (borrador o publicada), configuración individual, slug y acceso al constructor. Los botones conectan páginas según la sección 9.

## 17. Tracking desde el constructor

Las páginas publicadas emiten los eventos del catálogo de tracking. Para cumplir «todo rastreado de principio a fin», se agregan tres eventos como **Propuesta**: `button_clicked` (con el `element_id` del botón), `popup_opened` y `countdown_expired`. El `element_id` deja además preparado el camino para los mapas de calor futuros. El constructor no crea un tracking propio: las páginas publicadas envían sus eventos al tracking central, con `visitor_id`, `session_id`, `funnel_id`, `page_id`, fuente y UTM, para conservar la atribución.

## 18. Idioma

Los textos del sistema dentro de las páginas públicas (validaciones de formulario, calendario de reserva, mensajes) salen en el **idioma de la cuenta**. Lo que escribe el usuario no se traduce automáticamente. El constructor guarda `locale` en cada página, sin interfaz para cambiarlo.

## 19. Arquitectura técnica para construirlo por etapas (Recomendado)

| Módulo | Responsabilidad |
|---|---|
| Modelo de documento | Esquema JSON, versionado y migraciones |
| Renderizador | Convierte el JSON en página; **compartido** por el editor y la página pública; sin código de edición |
| Registro de elementos | Cada elemento se define en un solo lugar: tipo, valores por defecto, esquema de propiedades, componente de render y panel del inspector. Agregar un elemento es agregar una carpeta |
| Estado del editor | Selección, arrastre, deshacer y rehacer |
| Sistema de estilos | Estilos globales, individuales y por dispositivo |
| Biblioteca | Plantillas, bloques, pop-ups y favoritos |
| Persistencia | Guardado, versiones y publicación a través de repositorios (Fase A local, Fase B Supabase) |
| Integración | Embudos, formularios, calendario, tracking y CRM |

### 19.1 Reglas técnicas (Recomendado)

- TypeScript con tipado estricto (el stack del PRD ya lo incluye). Los tipos del documento y sus validadores viven en un solo lugar.
- Un repositorio por tipo de recurso: páginas, plantillas, bloques, pop-ups, archivos y versiones (por ejemplo, `PageRepository`, `TemplateRepository`, `BlockRepository`, `PopupRepository`, `MediaRepository` y `VersionRepository`). Los componentes nunca usan IndexedDB directamente; en la Fase B solo cambia la implementación.
- Reutilizar componentes, no duplicar código, no hacer cambios masivos innecesarios y documentar las decisiones técnicas importantes.

### 19.2 Equivalencias con el borrador anterior

| Borrador anterior | En este proyecto |
|---|---|
| Workspace, `workspaceId` | `organizations`, `organization_id` |
| Nombres en camelCase | `snake_case` (Anexo A) |
| PageDocument | `funnel_pages.draft_content` |
| PageVersion | `page_versions` |
| PagePublication | `published_snapshots` |
| Template, Block, Popup | `library_resources` (`resource_type`: `template`, `funnel_template`, `block`, `popup`) |
| LibraryFavorite | `library_favorites` |
| MediaAsset | `media_assets` |
| EditorDraft | Copia local de recuperación (sección 13) |
| Sección interna | Columnas internas |

### 19.3 Seguridad y publicación (Recomendado)

- En la Fase A, IndexedDB no da aislamiento real entre clientes. En la Fase B los permisos se validan en servidor, con aislamiento por organización.
- El renderizador público muestra solo documentos publicados y autorizados.
- El contenido enriquecido se sanea antes de guardarse y de mostrarse.
- Las URLs externas (botones, imágenes, vídeos, redes) se tratan como datos no confiables: se validan y no se permiten esquemas peligrosos como `javascript:`. Los vídeos solo se incrustan desde los proveedores admitidos.
- Ningún secreto en el navegador ni en el documento visual. Los endpoints públicos (formularios, reservas, tracking) llevan validación y límites de solicitudes (Anexo A, sección 2.4).

### 19.4 El panel y las páginas del cliente (Recomendado)

- El panel, incluido el editor, usa el **Anexo B (System Branding ScaleV3)**, con modo claro y oscuro. Allí están los tokens, los componentes y la asignación de colores del editor.
- Las páginas que construye el cliente se personalizan de forma independiente: colores, tipografías, fondos, botones, bordes, espaciados y estilos de los elementos. El branding del panel no se impone a las páginas públicas.

### 19.5 Reglas de experiencia (Recomendado)

Selección siempre evidente; paneles que no cambian de tamaño de forma impredecible; indicadores claros al arrastrar; confirmación antes de reemplazar una página con una plantilla; sin diálogos innecesarios en operaciones reversibles; estado de guardado visible; Guardar separado de Publicar; sin cambios perdidos al cambiar de dispositivo; nombres comprensibles para los elementos; propiedades accesibles sin navegar por muchos paneles; los controles del editor nunca aparecen en la página pública.

## 20. Sub-bloques de construcción

B2 se divide en cinco sub-bloques para que Google AI Studio construya por etapas. El total sigue siendo 16 bloques (B0 a B15).

| Sub-bloque | Entregable | Listo cuando |
|---|---|---|
| **B2.1** Modelo y renderizador | Esquema JSON, ejemplo, migraciones, renderizador, registro de elementos con Titular, Párrafo, Imagen y Botón mínimos | Una página en JSON se dibuja igual en el editor y en la vista pública |
| **B2.2** Lienzo y estructura | Lienzo, selección, navegador de estructura sincronizado, ribbons, duplicar, eliminar y mover con botones | Seleccionar en el lienzo y en el árbol da el mismo resultado |
| **B2.3** Arrastrar y soltar | Catálogo a lienzo, mover, clic para insertar, línea guía, destinos válidos | Se arma una página con secciones, columnas y elementos solo arrastrando |
| **B2.4** Catálogo e inspector | Los 20 elementos, propiedades comunes y específicas, estilos globales, pestaña Página | Cada propiedad se ve cambiar en tiempo real |
| **B2.5** Responsive y deshacer | Tres modos con cascada, visibilidad por dispositivo, deshacer y rehacer | Un cambio en móvil no altera escritorio |
| **B3** Biblioteca y pop-ups | Las cuatro pestañas, editor de pop-ups, plantillas de embudo | Una plantilla pide confirmación antes de reemplazar; un bloque se inserta al final |
| **B4** Guardado y publicación | Autoguardado, versiones, vista previa, publicar, borrador posterior, compartir y clonar; validación del documento antes de renderizar y recuperación ante un documento dañado | La página pública no cambia hasta volver a publicar y un documento dañado se detecta sin romper la página |

Cada sub-bloque termina con la regla del Master Prompt: la herramienta resume lo hecho, lo simulado, lo probado y lo que falta, comprueba que no se rompió lo construido antes (regresión) y espera aprobación.

## 21. Criterios de aceptación del constructor

| # | Criterio |
|---|---|
| 1 | Clic en una sección del catálogo la agrega al final de la página |
| 2 | Clic en un elemento lo agrega al final de la columna seleccionada |
| 3 | Al arrastrar una sección aparece la línea «Soltar aquí»; al arrastrar un elemento, «Insertar [elemento] aquí» |
| 4 | No se puede soltar un elemento fuera de una columna ni una sección dentro de otra |
| 5 | El lienzo y el navegador de estructura quedan siempre sincronizados |
| 6 | Cambiar el nivel de un titular entre H1 y H4 se refleja al instante; no existen H5 ni H6 |
| 7 | Duplicar crea la copia justo debajo del original |
| 8 | Eliminar y mover funcionan desde el ribbon y desde el navegador |
| 9 | Un cambio en móvil o tablet no modifica escritorio |
| 10 | Un elemento hereda la tipografía global y puede sobrescribirla |
| 11 | La cuenta regresiva funciona con fecha fija y desde la llegada del visitante; las unidades visibles son elegibles; al terminar hace la acción elegida |
| 12 | El Formulario SSP permite elegir uno de los formularios ya creados (incluidas las encuestas de calificación), no crea uno nuevo y no carga agendamientos; los formularios normales se pueden colocar en cualquier parte del embudo |
| 13 | El botón normal no abre pop-ups; el Botón pop-up abre el pop-up elegido |
| 14 | Insertar una plantilla pide confirmación y solo entonces reemplaza el contenido de esa página |
| 15 | Insertar un bloque lo agrega al final sin tocar lo existente |
| 16 | Un recurso insertado es una copia independiente del original |
| 17 | Crear un embudo desde una plantilla permite elegir qué páginas incluir |
| 18 | Deshacer y rehacer funcionan con los botones y con Ctrl+Z y Ctrl+Y |
| 19 | Los cambios posteriores a publicar quedan como borrador hasta volver a publicar |
| 20 | La página guardada es un JSON con `schema_version`, sin HTML libre |
| 21 | Un nodo de tipo desconocido no rompe la página |
| 22 | Se crean secciones de 1, 2, 3 y 4 columnas y columnas internas dentro de una columna |
| 23 | Tras mover, duplicar o eliminar no quedan nodos sin contenedor válido ni dos nodos con el mismo id |
| 24 | Duplicar una sección duplica sus columnas y elementos, con ids nuevos |
| 25 | Guardar guarda el borrador sin publicar; Publicar es una acción independiente; el estado de guardado se ve |
| 26 | La vista previa oculta paneles, inspector, ribbons e indicadores del editor |
| 27 | Se puede guardar la página actual como plantilla personal y una sección como bloque, sin datos operativos |
| 28 | Marcar un favorito conserva la referencia al original y no crea una copia |
| 29 | Se pueden crear, editar, previsualizar y asociar pop-ups a un Botón pop-up |
| 30 | La biblioteca distingue los recursos del sistema de los personales |
| 31 | Editor y renderizador público están separados y los componentes usan repositorios, no IndexedDB directamente |
| 32 | El contenido enriquecido se sanea y las URLs externas se validan (sección 19.3) |
| 33 | Un botón conserva los parámetros de atribución al navegar y registra el clic |
| 34 | Cambiar de dispositivo no pierde cambios y el contenido mantiene su orden |
| 35 | Las redes sociales admiten enlaces a perfiles y botones para compartir |
| 36 | No se pueden crear páginas fuera de un embudo; al crear el embudo el usuario elige qué páginas incluir |
| 37 | El Calendario SSP permite elegir un tipo de cita ya creado y muestra el calendario de reserva dentro de la página |

## 22. Fuera del alcance del constructor

Carruseles, animaciones, código personalizado, posicionamiento libre al píxel y pruebas A/B (salvo aprobación). Copiar y pegar entre páginas. H5 y H6. Otros disparadores de pop-up distintos del botón (salida, tiempo, scroll). Pop-ups dentro de pop-ups. Edición colaborativa en tiempo real. El editor de la tarjeta virtual (es aparte).

## 23. Pendientes

| # | Pendiente |
|---|---|
| 1 | Resuelto el 19 de diciembre de 2026: el Formulario SSP carga solo formularios y el Calendario SSP carga los agendamientos; se mantienen los dos |
| 2 | Acciones del botón adicionales: teléfono, WhatsApp, correo |
| 3 | Nichos y cantidad de plantillas de embudo iniciales |
| 4 | URL por defecto y reglas de publicación |
| 5 | Aprobar el catálogo y las propiedades marcadas como Propuesta (sección 6) |
| 6 | Verificar con el prototipo de Ivan (HTML o ZIP) las propiedades que hoy son Propuesta |
| 7 | Resuelto el 19 de diciembre de 2026: páginas fuera de un embudo quedan fuera del MVP |
| 8 | Resuelto en lo principal (Facebook, Instagram, WhatsApp, LinkedIn, X y personalizada). Verificar en B2.4 si Instagram permite compartir por enlace; si no, ese botón enlaza al perfil o copia el enlace |
| 9 | Proporciones exactas de columnas permitidas |
| 10 | Catálogo de fuentes disponibles para las páginas |
| 11 | Elementos permitidos dentro de un pop-up |
| 12 | Opciones específicas de cada proveedor de vídeo |
| 13 | Límites por plan de recursos personales de la biblioteca (plantillas, bloques y pop-ups) |
| 14 | Gestión avanzada de archivos multimedia (cuota y formatos) |
| 15 | Resuelto el 19 de diciembre de 2026: System Branding recibido; ver Anexo B |

---

## Instrucción para Google AI Studio en los bloques B2 a B4

```
Para construir el constructor visual (B2, B3 y B4) sigue exactamente el Anexo C adjunto. Construye un solo sub-bloque por vez (B2.1, B2.2, B2.3, B2.4, B2.5, luego B3 y B4), en ese orden, y no avances sin mi aprobación. Respeta el vocabulario del Anexo C (sección, columna, columnas internas, elemento; "bloque" solo en la biblioteca). Las páginas se guardan como JSON versionado y el renderizador es compartido entre el editor y la vista pública. Todo acceso a datos pasa por repositorios; no uses localStorage ni IndexedDB directamente desde los componentes. Usa una librería de arrastrar y soltar probada y dime cuál elegiste y por qué. Lo marcado como Propuesta puedes implementarlo, pero indícame qué parte era propuesta. Si algo no está definido, pregúntame. No sustituyas el constructor por un formulario que genere una página estática ni simules lo que debe ser interactivo: el arrastrar y soltar, la selección y el guardado deben funcionar de verdad. Usa TypeScript con tipado estricto, reutiliza componentes y no hagas cambios masivos innecesarios. No introduzcas Firebase ni conectes Supabase todavía. Documenta las decisiones técnicas importantes. Al terminar cada sub-bloque dime qué implementaste, qué probaste, qué comprobaste de lo anterior (regresión) y qué queda pendiente, y espera mi aprobación. Antes de escribir código, resume en tres líneas tu plan para el sub-bloque.
```
