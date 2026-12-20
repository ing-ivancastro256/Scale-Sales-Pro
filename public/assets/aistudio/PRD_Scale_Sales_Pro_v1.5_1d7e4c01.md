# Product Blueprint™ (PRD) — Scale Sales Pro

| Campo | Detalle |
|---|---|
| Producto | Scale Sales Pro (icono SSP) |
| Versión | PRD 1.5 — borrador para aprobación |
| Fecha | 19 de diciembre de 2026 |
| Fuente de verdad | Documento Maestro actualizado R1 (versión de trabajo 1.0 consolidada, 30 de noviembre de 2026) |
| Plantilla | Product Blueprint™ de 20 campos (Bono #4, Software To Cash™) |
| Construcción inicial | Google AI Studio con datos locales (Fase A); enlace con Supabase al final (Fase B) |
| Documentos que viajan con este PRD | Anexo A: Modelo de base de datos (versión 1.4, archivo aparte) · Anexo B: System Branding ScaleV3 (versión 1.1, archivo aparte, con una imagen de referencia) · Anexo C: Constructor visual (versión 1.3, archivo aparte) |

**Convención de estados.** *Decidido*: decisión explícita del Documento Maestro o de Ivan. *Propuesta*: sugerida en este documento, requiere aprobación. *Pendiente*: dato no definido; no se inventa. Cuando el PRD 1.0 original y una decisión posterior se contradicen, prevalece la posterior. Este PRD no introduce funcionalidades nuevas sin marcarlas como Propuesta.

---

## Cambios de la versión 1.5 (19 de diciembre de 2026)

- **Formulario SSP y Calendario SSP:** el Formulario SSP carga solo formularios (incluidas las encuestas de calificación). El Calendario SSP es el widget que carga los agendamientos. Se mantienen los dos.
- **Redes sociales:** Facebook, Instagram, WhatsApp, LinkedIn, X y una red personalizada, tanto para enlaces de perfil como para botones de compartir.
- **Logo:** por ahora solo el nombre en texto, «Scale Sales Pro». Icono provisional: «SSP» en blanco sobre un cuadrado negro.
- **Tema:** se usa el System Branding completo, en claro y oscuro (decidido).
- **Prompt de arranque:** reescrito. Pide a Google AI Studio un plan de bloques (sin código) para que Ivan lo apruebe, y luego se construye un bloque por vez con aprobación.
- **Anexos:** A versión 1.4, B versión 1.1 y C versión 1.3.


## Cambios de la versión 1.4 (19 de diciembre de 2026)

- **Nuevo Anexo B, System Branding ScaleV3:** es la base visual del panel y reemplaza los valores base anteriores (color primario #2848F0, tipografía Poppins). Identidad monocromática sin color de marca, tema claro y oscuro, tipografía Inter, tokens listos para usar.
- **Imagen de referencia:** la imagen del System Brand sirve de referencia de composición; si contradice los tokens, mandan los tokens.
- **Páginas:** el MVP solo crea embudos; no hay páginas independientes. Al crear un embudo, el usuario elige qué páginas incluir.
- **Formulario SSP:** es un widget que conecta uno de los formularios ya creados (la corrección del 19 de diciembre aclara que no carga agendamientos; ver versión 1.5). Los formularios normales (completo, inline y dos pasos) son formularios que se colocan en cualquier parte del embudo.
- **Redes sociales:** enlaces a perfiles y botones para compartir.
- **Anexo C versión 1.2 y Anexo A versión 1.3:** ajustados a lo anterior.


## Cambios de la versión 1.3 (19 de diciembre de 2026)

- **Nuevo Anexo C (constructor visual):** reúne en un solo archivo la especificación del constructor, la biblioteca y el guardado y publicación. El bloque B2 se divide en cinco sub-bloques (B2.1 a B2.5); el total sigue siendo 16 bloques.
- **Vocabulario fijo:** sección, columna, columnas internas y elemento. «Bloque» se usa solo dentro de la biblioteca.
- **Titulares:** H1 a H4. No existen H5 ni H6, ni un elemento «subtítulo» (el subtítulo es el H2).
- **Catálogo:** 8 estructuras y 20 elementos. El formulario SSP enlaza un formulario ya creado; el calendario SSP, un tipo de cita ya creado.
- **Pop-ups:** se abren solo desde el elemento «Botón pop-up». El botón normal no abre pop-ups.
- **Acciones del botón:** siguiente página del embudo, página específica o URL externa.
- **Plantillas de embudo completo:** existirán. Se eligen al crear un embudo y el usuario escoge qué páginas incluir. Una plantilla de página se inserta en una página del embudo con confirmación de reemplazo.
- **Cuenta regresiva:** fecha fija o desde la llegada del visitante; unidades visibles elegibles; al terminar, nada, redirigir a una URL o ir a otra página del embudo.
- **Duplicar:** la copia se crea justo debajo. Copiar y pegar entre páginas queda fuera por ahora.
- **Guardado:** el prototipo solo tiene guardado manual. El autoguardado y el historial de versiones son recomendación (Anexo C, sección 13).
- **Anexo C versión 1.1:** incorpora lo complementario del borrador anterior del constructor (ChatGPT): principios, seguridad, reglas de integridad, equivalencias con el modelo de datos, más propiedades por elemento y 13 criterios de aceptación nuevos (34 en total). Lo que contradecía decisiones de Ivan se descartó.
- **Anexo A (versión 1.2):** correcciones derivadas de lo anterior (el tipo de formulario `ssp` se elimina; se agrega `funnel_template`; los pop-ups no tienen disparo propio).

## Cambios de la versión 1.2 (19 de diciembre de 2026)

- **Precio:** STARTER anual confirmado en USD 290.
- **Citas al mes:** se elimina como límite. Los planes se limitan solo por contactos (leads), que entran por los embudos y las páginas y quedan rastreados de principio a fin.
- **Tope de contactos:** al llegar al tope de FREE (500) hay que pasar a STARTER. Los leads nuevos no se pierden: quedan bloqueados hasta actualizar el plan (Recomendado).
- **Planes visibles:** en el lanzamiento se muestran y venden los tres: FREE, STARTER y PRO.
- **CRM de PRO:** CRM estilo Pipedrive, con tablero Kanban y una ficha de contacto que abre toda la trazabilidad. Alcance en el campo 10 (Recomendado).
- **Idioma:** un solo idioma por cuenta (español por defecto o inglés). Al elegirlo, la interfaz, los textos del sistema en las páginas públicas, los emails y las plantillas salen en ese idioma.
- **Base de datos:** nombres del Anexo A aprobados. Permisos del rol Member, retención, clonado y modelo de ventas y pagos definidos como recomendación (Anexo A, versión 1.1).

### Cambios de la versión 1.1 (19 de diciembre de 2026)

- **Stack confirmado:** Next.js App Router desde la Fase A; Google AI Studio permite push y pull con GitHub; Vercel se usa en la Fase B.
- **Planes:** el plan BASIC pasa a llamarse **STARTER**. Los planes son FREE, STARTER y PRO.
- **Plan gratuito:** permanente, sin prueba por días, con tope de **500 contactos** en el CRM. Nuevos topes: STARTER 5.000 y PRO 25.000 contactos.
- **Idiomas:** la interfaz sale en español (por defecto) e inglés desde el MVP, con cambio a nivel de cuenta (ver versión 1.2) y un sistema listo para añadir más idiomas.
- **CRM y planes:** el CRM se construye completo desde el inicio, con funciones activadas según el plan. Los tres planes se construyen y el tipo de cuenta puede cambiarse.
- **Base de datos:** nuevo Anexo A, con afiliados, idiomas y capacidades futuras ya previstos.
- **Pantallas:** no habrá bocetos por ahora; se usará un documento de branding como base visual.
- **Bloques de construcción:** 16 en total (B0 a B15).

---

## Ajuste de construcción: dos fases

**Decisión (Ivan, 19 de diciembre de 2026):** el producto se construye primero en Google AI Studio sin proveedor de backend, y se enlaza con Supabase al final.

| Fase | Qué es | Persistencia |
|---|---|---|
| Fase A — Prototipo local | Se construyen todos los bloques funcionales (16 bloques, B0 a B15) en Google AI Studio con Next.js App Router. Todo funciona dentro del navegador. | localStorage e IndexedDB, siempre detrás de una capa de datos intercambiable |
| Fase B — Enlace con Supabase | Se sustituye la capa local por Supabase (PostgreSQL, Auth, RLS, Storage), se activan los servicios reales y se despliega. | Supabase PostgreSQL |

**Todavía no se crea el proyecto de Supabase.** Solo se crea cuando Ivan lo autorice, al cerrar la Fase A.

**Confirmado por Ivan (19 de diciembre de 2026):** la Fase A usa Next.js App Router; Google AI Studio permite push y pull con GitHub, así que el código se versiona en GitHub desde el primer bloque; Vercel se usa después, en la Fase B.

### Reglas de portabilidad (obligatorias desde el primer bloque)

1. **Capa de datos con repositorios.** Ninguna pantalla ni componente accede directamente a localStorage ni a IndexedDB. Todo pasa por repositorios con una interfaz fija (por ejemplo, `ContactsRepository`) con implementación `Local` ahora y `Supabase` después.
2. **Reparto del almacenamiento.** localStorage solo para datos pequeños (sesión simulada, organización activa, preferencias de interfaz, banderas). IndexedDB para todo lo demás (páginas en JSON, versiones, contactos, citas, eventos, imágenes). Motivo: localStorage es síncrono y de cupo reducido (aproximadamente 5 MB por origen; varía según el navegador, conviene verificarlo).
3. **Modelo igual al futuro SQL.** Cada tabla del Anexo A es un *object store* de IndexedDB con el mismo nombre y los mismos campos (snake_case). Identificadores UUID, fechas en ISO 8601 UTC, importes en centavos con moneda.
4. **Multi-tenant desde el día uno.** Toda entidad de negocio lleva `organization_id`, aunque en local exista una sola organización. Los repositorios siempre filtran por organización.
5. **Servicios con interfaz.** Auth, Email, Reservas, Tracking, Billing e Integraciones se programan contra una interfaz con implementación simulada (*mock*) en Fase A y real en Fase B.
6. **JSON versionado.** Las páginas del constructor se guardan como estructura JSON con `schema_version` y funciones de migración; nunca HTML libre.
7. **Entitlements configurables.** Los límites por plan viven en datos (`plan_entitlements`), no en el código.
8. **Respaldo.** Exportar e importar todos los datos locales en un archivo JSON. Sirve de protección y de semilla para migrar a Supabase.
9. **Sin secretos en el cliente.** Ninguna clave de API real dentro del código de la aplicación en ninguna fase.
10. **Idiomas desde el día uno.** Todo texto de la interfaz sale de archivos de idioma (español e inglés) mediante claves; nunca texto fijo dentro de los componentes. El idioma es uno solo por cuenta y se guarda en la organización.
11. **Next.js App Router y datos locales.** localStorage e IndexedDB solo existen en el navegador: los componentes que leen o escriben datos locales son de cliente (`'use client'`). El renderizado en servidor de las páginas públicas (importante para SEO) llega en la Fase B.

### Qué se puede validar en Fase A y qué no

| Se valida de verdad en Fase A | Solo se simula en Fase A y se valida en Fase B |
|---|---|
| Constructor visual, biblioteca, pop-ups, versiones | Autenticación real |
| Tarjeta virtual, embudos, formularios y scoring | Aislamiento entre organizaciones (RLS) y permisos |
| Lógica de disponibilidad y estados de citas | Reserva atómica con varios usuarios a la vez |
| CRM, oportunidades, ventas y pagos registrados | Páginas públicas con URL real accesibles a visitantes externos |
| Eventos de tracking, atribución y Customer Journey (en un solo navegador) | Tracking de visitantes reales y consentimiento |
| Dashboard y analítica sobre datos locales | Emails reales (Resend), webhooks de Hotmart, dominios propios |
| Entitlements, límites y mensajes de actualización | Credenciales cifradas, rate limiting y protección antiabuso |
| Interfaz del Super Admin con datos de demostración | Super Admin autorizado en backend, auditoría |

### Plan por bloques: qué se hace en cada fase

| Bloque | Entregable (Documento Maestro §21) | Fase A (local) | Fase B (Supabase) |
|---|---|---|---|
| B0 | Fundaciones | Proyecto Next.js (App Router) con GitHub, capa de repositorios, auth simulada, organización local, planes y entitlements, sistema de idiomas (español e inglés) | Proyecto Supabase, Auth real, RLS, entornos y Vercel |
| B1 | Shell y dashboard | Completo | Consultas reales |
| B2 | Motor visual (en cinco sub-bloques, B2.1 a B2.5; ver Anexo C) | Completo | — |
| B3 | Biblioteca y pop-ups | Completo con plantillas semilla locales | Plantillas del sistema y personales en base de datos |
| B4 | Guardado y publicación | Autoguardado, borradores, versiones, vista previa, publicación simulada, clonado por JSON | URLs públicas reales, snapshots publicados, enlace de compartir real |
| B5 | Embudos | Completo | — |
| B6 | Tarjeta virtual | Completo (QR generado en local, sello por plan) | URL pública real, dominio propio |
| B7 | Formularios | Completo (scoring, creación de contacto) | Endpoint público con rate limiting |
| B8 | Calendario | Disponibilidad, tipos, zona horaria, reservas con transacciones de IndexedDB, estados, confirmaciones simuladas | Reserva atómica en backend, emails reales, reuniones |
| B9 | Tracking | visitor/session, UTM, first/last touch, eventos, deduplicación, timeline | Ingesta pública, consentimiento, retención |
| B10 | CRM | Completo | — |
| B11 | Analítica | Completo sobre datos locales | Vistas y consultas SQL |
| B12 | Integraciones | Pantallas de conexión, servicios simulados, vídeo embebido por URL | Resend, proveedores de email, Hotmart, píxeles, API y webhooks |
| B13 | Billing | Límites reales por entitlements, mensajes de actualización, selector para cambiar el tipo de cuenta (FREE, STARTER, PRO), simulador de eventos de suscripción | Checkout y webhooks de Hotmart idempotentes |
| B14 | Super Admin | Interfaz con datos de demostración | Panel protegido en backend y auditoría |
| B15 | QA y lanzamiento | Pruebas funcionales y responsive, revisión de textos en español e inglés | Seguridad, aislamiento con dos organizaciones, rendimiento, backups, observabilidad, pruebas end-to-end |

### Fase B — secuencia de enlace con Supabase (cuando se autorice)

1. Crear el proyecto de Supabase y ejecutar el script SQL del Anexo A.
2. Activar RLS en todas las tablas con `organization_id` y escribir las políticas.
3. Implementar los repositorios `Supabase` con la misma interfaz que los `Local`.
4. Exportar los datos locales a JSON e importarlos como datos semilla (sin renombrar campos).
5. Cambiar Auth simulada por Supabase Auth; mover archivos a Storage.
6. Activar los servicios reales (Resend, Hotmart, dominios) y los endpoints públicos con rate limiting.
7. Ejecutar la prueba de aislamiento con dos organizaciones antes de cualquier lanzamiento.

---

## 1. Resumen Ejecutivo

Scale Sales Pro es una plataforma SaaS B2B multi-tenant que integra en un solo flujo la captación, la conversión, la agenda, la gestión de contactos y la medición para coaches, consultores, mentores, profesionales independientes y negocios de servicios que venden conocimiento, asesoría o servicios profesionales. Permite crear una tarjeta virtual tipo Linktree, embudos con un constructor visual de arrastrar y soltar, formularios con calificación por reglas, reservas de citas y un CRM, todo con un tracking central que conserva la atribución del prospecto desde la red social hasta la cita, la oportunidad, la venta y el pago. Resuelve la fragmentación del proceso comercial entre herramientas desconectadas. Su mercado inicial es hispanohablante, con foco en Latinoamérica. No garantiza ventas: proporciona la infraestructura para organizar y medir el proceso.

## 2. Cliente Ideal

| Elemento | Definición |
|---|---|
| Nicho | Marketing, ventas, negocios, emprendimiento, desarrollo profesional y servicios especializados |
| Tipo de cliente y profesión | Coaches, consultores, mentores, formadores, asesores, especialistas independientes y negocios de servicios que venden conocimiento, asesoría, acompañamiento, formación o servicios profesionales |
| Tamaño del negocio | Profesional independiente, emprendedor, microempresa o pequeño negocio; normalmente una persona al inicio |
| Nivel tecnológico | Básico a avanzado, sin necesidad de programar |
| Experiencia previa con herramientas similares | Hipótesis por validar: ya combina varias herramientas sueltas (redes, página de enlaces, landing, formularios, calendario, hojas de cálculo, CRM, email marketing) |
| Mercado inicial | Hispanohablante, foco en Latinoamérica; preparado para internacionalización e inglés |
| Usuario principal | Una persona (rol Owner); los equipos de hasta 5 usuarios llegan con PRO |

**Segmentos secundarios:** creadores de contenido que monetizan audiencia, freelancers y pequeñas agencias que gestionan su propio proceso comercial.

**No prioritarios al inicio:** grandes empresas con CRM corporativo complejo, agencias que exigen white label, equipos comerciales grandes, usuarios que buscan solo email marketing o un ERP.

## 3. Problema Principal

**En una frase:** el proceso de captación y conversión de prospectos está fragmentado entre herramientas desconectadas, y el profesional no puede seguir a cada prospecto de punta a punta ni saber qué canal le trae clientes.

| Aspecto | Descripción (hipótesis por validar con usuarios) |
|---|---|
| Cómo afecta en el día a día | Datos dispersos entre redes, página de enlaces, landing, formularios, calendario, hojas de cálculo, CRM y email; duplicación de información; fricción en cada salto entre herramientas |
| Qué ocurre si no se resuelve | Leads sin seguimiento, poca visibilidad de qué canal convierte, decisiones comerciales a ciegas |
| Costo económico | Pago de varias suscripciones y ventas que se pierden por falta de seguimiento (sin cifras: no hay datos validados) |
| Costo de tiempo | Trabajo manual para copiar y reconciliar datos entre herramientas |
| Costo emocional | Desorden, incertidumbre sobre qué funciona y sensación de perder oportunidades |

Las consecuencias económicas, operativas y emocionales son hipótesis. Deben validarse con entrevistas o pruebas antes de usarse como argumento de venta.

## 4. Objetivo del Producto (Antes → Después)

**Antes:** el profesional capta prospectos en redes y los reparte entre varias herramientas que no se hablan; pierde datos, no sabe qué canal funciona y dedica tiempo a unir las piezas a mano.

**Después:** el profesional tiene un solo sistema donde cada prospecto entra por la tarjeta o el embudo, se califica, agenda una cita y queda registrado en el CRM con su atribución completa; ve en un dashboard cuántos visitantes, leads, citas, ventas y cobros genera cada canal.

| Elemento | Definición |
|---|---|
| Qué hará el software | Captura prospectos, los califica con reglas, agenda citas, los gestiona en un CRM y mide todo el recorrido |
| Resultado que entrega | Un flujo comercial integrado: descubrimiento → lead → cita → oportunidad → venta → pago |
| Beneficio principal | Centralizar el recorrido del prospecto conservando identidad, contexto y atribución |
| Beneficios secundarios | Menos suscripciones y herramientas; seguimiento ordenado de leads; visibilidad de conversión por canal; sin programar |
| Diferenciador principal | Un flujo comercial integrado y anichado a negocios de servicios (no una colección de herramientas sueltas ni una plataforma genérica todo-en-uno), con un constructor visual propio y atribución que no se pierde entre módulos |

## 5. Matriz Dolor/Fricción → Funcionalidad

**Estado: provisional.** Esta matriz se deriva del problema descrito en el Documento Maestro (§2), no de la investigación del Paso #2. Reemplazar por la matriz real del Paso #2 cuando se enlace. Regla: si una funcionalidad no se relaciona con un dolor, no entra al MVP.

| # | Dolor o fricción (hipótesis) | Funcionalidad del MVP | Módulo | Bloque |
|---|---|---|---|---|
| 1 | Presencia en redes sin una ruta clara hacia la venta | Tarjeta virtual con botones hacia embudos, WhatsApp, web | Tarjeta virtual | B6 |
| 2 | Landing, VSL y formularios en herramientas distintas | Embudos y constructor visual con páginas conectadas | Embudos, Constructor | B2, B5 |
| 3 | Dificultad para armar páginas de conversión sin programar | Constructor drag-and-drop, plantillas y bloques | Constructor, Biblioteca | B2, B3 |
| 4 | Prospectos que no encajan consumen tiempo de agenda | Formulario con scoring por reglas que decide el paso al calendario | Formularios | B7 |
| 5 | Fricción para agendar, dobles reservas, sin confirmación | Calendario nativo, reserva atómica, email de confirmación | Calendario | B8 |
| 6 | Datos dispersos y duplicados en hojas de cálculo | Contacto único con historial y timeline | CRM | B7, B10 |
| 7 | Leads sin seguimiento | Pipeline, actividades, notas y tareas | CRM | B10 |
| 8 | No se sabe qué canal convierte | Tracking central, UTM, first/last touch, Customer Journey | Tracking, Analítica | B9, B11 |
| 9 | Se confunde lo vendido con lo cobrado | Oportunidades, ventas y pagos registrados; dashboard vendido / cobrado / pendiente | CRM, Analítica | B10, B11 |
| 10 | Costo de varias suscripciones | Plataforma unificada con planes y límites | Billing | B13 |

## 6. MVP (Funcionalidades Principales)

El MVP es el alcance de «MVP / lanzamiento» del roadmap (Documento Maestro §20). En Fase A todo se construye con datos locales (ver «Ajuste de construcción»).

| Módulo | Funcionalidades del MVP | Bloque |
|---|---|---|
| Cuenta y multi-tenant | Registro e inicio de sesión; al registrarse se crea la organización con plan FREE; modelo con varias organizaciones y varios usuarios por organización (el plan inicial limita a uno); entitlements por plan; idioma de la cuenta: español (por defecto) o inglés; al elegirlo, la interfaz, los textos del sistema en páginas públicas, los emails y las plantillas salen en ese idioma | B0 |
| Dashboard | KPIs, tendencias, próximas citas, actividad reciente, alertas (ver campo 9) | B1 |
| Constructor visual | Especificación completa en el **Anexo C**. Lienzo editable; navegador de estructura sincronizado; inspector contextual; arrastrar y soltar con línea guía («Soltar aquí» en secciones, «Insertar [elemento] aquí» en elementos); clic para insertar (la sección va al final de la página, el elemento al final de la columna seleccionada); catálogo cerrado de 8 estructuras (secciones y columnas internas de 1 a 4 columnas) y 20 elementos: titular H1 a H4, párrafo, lista, editor de texto, imagen, vídeo, audio, icono, botón, botón pop-up, formulario (cuatro variantes, incluido el formulario SSP), calendario SSP, separador, espaciador, cuenta regresiva, preguntas frecuentes y redes sociales; tres modos responsive (escritorio, tablet, móvil) con cambios independientes; estilos globales; configuración de página (SEO, slug, fondo, tipografías, tracking); duplicar; deshacer y rehacer. Se construye en cinco sub-bloques (B2.1 a B2.5) | B2 |
| Biblioteca y pop-ups | Panel emergente dentro del constructor, con cuatro pestañas. Plantillas de página (reemplazan el contenido de esa página solo con confirmación); **plantillas de embudo completo** (se eligen al crear el embudo y el usuario escoge qué páginas incluir); bloques guardables (se insertan al final sin borrar); pop-ups con editor reducido, que se abren solo desde un «Botón pop-up»; favoritos; al insertar se crea una copia independiente. Bloques iniciales: cabecera, presentación de oferta, bullets, garantía incondicional, antes/después, bonos, sobre el autor, testimonios, preguntas y respuestas, urgencia, CTA de cierre y footer. Detalle en el Anexo C | B3 |
| Guardado y publicación | Guardado manual (decidido); autoguardado con debounce, respaldo temporal local e historial de versiones (recomendados, Anexo C sección 13); vista previa; publicar genera la URL pública y los cambios posteriores quedan en borrador; estados guardando, guardado y error; compartir y clonar un embudo como copia independiente (sin credenciales, dominios, contactos, citas ni datos comerciales) | B4 |
| Embudos | Crear, editar y eliminar; páginas con nombre, tipo, posición, estado, slug y conexión; plantilla inicial de cinco etapas (Captura, VSL/carta, Calificación, Agendamiento, Gracias), que no es obligatoria; crear un embudo desde una plantilla de embudo completo eligiendo qué páginas incluir; botones hacia la siguiente página, una página específica o una URL externa | B5 |
| Tarjeta virtual | Página pública mobile-first; editor de bloques; perfil (foto, nombre, subtítulo, bio, portada); enlaces y bloques extra (vídeo embebido, separadores, texto promocional, CTA); personalización de estilos; vista previa móvil en vivo; URL pública, SEO/social, QR; sello «Crea la tuya gratis con Scale Sales Pro» en FREE; dominio propio según plan | B6 |
| Formularios | Básicos en FREE; avanzados en STARTER (multi-paso, inline, dos pasos, lógica condicional); validaciones y mensajes; scoring determinista por reglas con umbral que decide el paso al calendario (sin IA); crea o actualiza el contacto, guarda respuestas y genera eventos | B7 |
| Calendario | Disponibilidad por días y horas, zona horaria, duración y tipos de cita; reserva pública desde funnels o enlace; buffers, antelación mínima, fechas bloqueadas y formulario previo; prevención de doble reserva; email de confirmación; estados agendada, completada, no asistió y cancelada; una reserva no crea una oportunidad con importe | B8 |
| Tracking | visitor_id, session_id, UTM, first-touch y last-touch; catálogo de eventos; deduplicación e idempotencia; asociación de contact_id sin sobrescribir la primera atribución; Customer Journey; consentimiento | B9 |
| CRM | CRM completo desde el inicio, con funciones activadas según el plan. FREE: lista básica de contactos (tope de 500) y citas. STARTER: Kanban, notas e historial. PRO: CRM estilo Pipedrive (ver campo 10). Estados iniciales: nuevo, contactado, calificado, cita agendada, no asistió, ganado, perdido. Actividades; oportunidades, ventas y pagos registrados como entidades separadas; un contacto puede tener varias oportunidades y ventas | B10 |
| Analítica | KPIs, conversión por etapa, fuentes y UTM, rendimiento por funnel y página; métricas de tarjeta, formularios y calendario; vendido frente a cobrado frente a pendiente | B11 |
| Integraciones | Ver campo 12 (qué entra al primer lanzamiento está pendiente) | B12 |
| Billing | Los tres planes (FREE, STARTER, PRO) con funciones activadas desde `plan_entitlements`; el tipo de cuenta puede cambiarse; límites aplicados desde `plan_entitlements`; mensaje claro y opción de actualizar al alcanzar un límite; suscripción del SaaS cobrada con Hotmart; webhooks de compra, activación, renovación, cancelación e impago, idempotentes | B13 |
| Super Admin | Panel separado y protegido; organizaciones, planes, límites, suscripciones y pagos; MRR, ARR, altas, cuentas activas, renovaciones, churn y conversión de FREE a pago; auditoría | B14 |

**Planes:** se construyen y se muestran los tres (FREE, STARTER y PRO), con las funciones activadas según el plan, de modo que el tipo de cuenta pueda cambiarse. En el lanzamiento PRO se vende sin IA ni heatmaps, que llegan en fases posteriores.

## 7. Lo Que NO Construiremos

### Fuera del MVP (producto)

| Capacidad | Cuándo, según el roadmap |
|---|---|
| IA generativa (AI Funnel Builder, Copy Assistant, Form Builder, Lead Scoring con IA, cualificación con IA, créditos de IA) | Fase IA posterior; queda prevista en el diseño |
| Programa propio de afiliados (interfaz, comisiones, pagos) | Fase posterior; al inicio se usa el programa nativo de Hotmart. Solo se preparan las tablas |
| Heatmaps | Fase avanzada |
| Automatizaciones del CRM y scoring por comportamiento | Fase posterior; el tracking ya registra el comportamiento |
| White label para agencias o revendedores | Fase avanzada |
| Workflows de setters y closers | Fase avanzada |
| Idiomas adicionales al español y al inglés | Futuro; el sistema queda listo para añadirlos |
| Más proveedores de pago (PayPal, Stripe), automatizaciones e integraciones adicionales | Futuro |
| Carruseles, animaciones, código personalizado, posicionamiento libre al píxel, pruebas A/B | Fuera salvo aprobación |
| Copiar y pegar elementos o secciones entre páginas (por ahora solo duplicar) | Posterior |
| Páginas web independientes, fuera de un embudo | Posterior; el MVP solo crea embudos |
| Pop-ups con otros disparadores (salida, tiempo, scroll); H5 y H6 | Fuera salvo aprobación |
| ERP, CRM corporativo complejo | No es objetivo del producto |
| Pasarela de pago propia, contabilidad o facturación fiscal, conciliación bancaria, cobranza automatizada | No es objetivo del producto |
| Plataforma de email marketing completa | No es objetivo del producto |
| Hosting propio de vídeo | Por valorar; el MVP usa vídeo embebido por URL |
| Firebase como base de datos | Descartado |

### Fuera de la Fase A (construcción local)

Proyecto real de Supabase, autenticación real, envío de emails reales, webhooks reales de Hotmart, dominios propios reales, píxeles reales en páginas públicas y cualquier clave de API real. Todo esto se simula con servicios de interfaz idéntica y se activa en la Fase B.

---

## 8. Flujo del Usuario (User Flow)

### Flujo A — Dueño de la cuenta (Owner)

1. **Registro:** crea su cuenta; el sistema crea su organización con plan FREE.
2. **Configuración inicial:** elige el idioma de la cuenta (español por defecto), completa su perfil y publica su tarjeta virtual (foto, nombre, bio, enlaces).
3. **Checkpoint «Sistema listo»:** al terminar el onboarding se le presenta la opción de pasar a STARTER (decisión previa de Ivan; no figura en el Documento Maestro).
4. **Creación del embudo:** elige una plantilla de embudo completo y qué páginas incluir (o parte de la plantilla inicial de cinco etapas, o crea uno propio) y lo edita en el constructor visual.
5. **Formulario y calendario:** configura el formulario de calificación con sus reglas de puntaje y define su disponibilidad y tipos de cita.
6. **Publicación:** previsualiza y publica; obtiene la URL pública. Comparte la tarjeta y el embudo en sus redes.
7. **Uso de la función principal:** los prospectos llegan, se crean contactos y citas, y los ve en el CRM.
8. **Gestión comercial:** registra actividades, crea oportunidades, marca ventas y registra pagos.
9. **Obtención del resultado:** ve en el dashboard visitantes, leads, citas, ventas, efectivo cobrado y saldo, por canal y por embudo.
10. **Crecimiento:** al alcanzar un límite del plan recibe un mensaje claro y la opción de actualizar.

### Flujo B — Visitante o lead (sin login)

1. Llega desde una red social a la tarjeta virtual (se registra visitor_id, session_id y UTM).
2. Entra al embudo: landing → VSL o carta de ventas.
3. Completa el formulario de calificación; el sistema suma el puntaje por reglas.
4. Si alcanza el umbral, pasa al calendario y reserva una cita. Si no lo alcanza, el comportamiento está **Pendiente** (**Propuesta:** mostrar una página o mensaje alternativo configurable).
5. Recibe el email de confirmación y llega a la página de gracias con instrucciones.
6. Queda registrado en el CRM con su atribución (first-touch y last-touch) y su Customer Journey.

**Recorrido de referencia:** red social → tarjeta → funnel → landing → VSL → formulario → calificación → calendario → cita → gracias → CRM → oportunidad → venta → pago.

**En Fase A:** el Flujo B se prueba abriendo la vista pública dentro del mismo navegador; los datos se guardan en IndexedDB. La prueba con visitantes externos reales llega en Fase B.

## 9. Dashboard y KPIs

### Dashboard (pantalla de entrada)

- Resumen por periodo (día, semana, mes) con tendencias.
- Próximas citas.
- Actividad reciente y contactos nuevos.
- Tareas pendientes.
- Alertas: embudos sin publicar y límites del plan próximos a alcanzarse.
- Rendimiento por funnel y por página, y fuentes y UTM.

### KPIs

| KPI | Definición | Origen |
|---|---|---|
| Visitantes | Visitantes únicos (visitor_id) en el periodo | Tracking |
| Leads | Contactos creados desde formularios o tarjeta | Formularios, CRM |
| Citas | Citas agendadas; con desglose por estado | Calendario |
| Oportunidades | Oportunidades creadas | CRM |
| Ventas cerradas | Cantidad de ventas ganadas | CRM |
| Valor vendido | Suma del importe de ventas cerradas | CRM |
| Efectivo cobrado | Suma de pagos recibidos | CRM |
| Saldo pendiente o vencido | Valor vendido menos efectivo cobrado; con vencidos | CRM |
| Conversión por etapa | Visitante → lead → cita → oportunidad → venta | Analítica |
| Tarjeta | Visitas, únicos, clics por botón y CTR | Tracking |
| Formularios | Inicios, envíos y tasa de cualificación | Formularios |
| Calendario | Vistas del calendario y reservas | Calendario |
| Tasa de asistencia (Propuesta) | Citas asistidas frente a citas agendadas, derivada de los estados de cita | Calendario |

**Reglas:** el dashboard distingue valor de ventas cerradas, efectivo recibido y saldo. Estas cifras del cliente no se confunden con el MRR de Scale Sales Pro (que vive en el Super Admin). La retención y el scroll del VSL tienen un alcance de MVP **Pendiente** de confirmar. Los cobros y el saldo se muestran en PRO; STARTER ve el valor vendido (ver «CRM por plan»). El tracking se registra siempre en todos los planes: el plan solo controla qué ve el usuario, de modo que al actualizar aparece todo el historial.

**En Fase A:** los cálculos se hacen sobre IndexedDB. En Fase B pasan a consultas o vistas SQL sin cambiar las definiciones.

## 10. Arquitectura Funcional (Módulos, Roles y Permisos)

### Módulos

| Módulo | Responsabilidad |
|---|---|
| Dashboard | KPIs, tendencias, próximas citas, actividad, alertas y salud comercial |
| Tarjeta virtual | Página pública tipo Linktree, editor de bloques, enlaces, CTA y métricas |
| Embudos | Funnels y páginas conectadas para captar y convertir |
| Constructor visual | Motor drag-and-drop reutilizable para páginas, embudos y pop-ups (Anexo C) |
| Biblioteca | Plantillas de página y de embudo, bloques, pop-ups y favoritos |
| Formularios | Captura, multi-paso, lógica condicional y scoring por reglas |
| Calendario | Disponibilidad, reservas, confirmaciones, estados y conexiones externas |
| CRM | Contactos, pipeline, actividades, oportunidades, ventas, pagos registrados e historial |
| Tracking | Eventos centralizados, visitantes, sesiones, atribución y Customer Journey |
| Analítica | Rendimiento de tarjeta, embudos, formularios, citas, fuentes y conversiones |
| Integraciones | Email, vídeo, calendario, reuniones, pagos, píxeles, API y webhooks |
| Dominios y billing | Dominios propios, planes, límites, suscripciones y pagos |
| Super Admin | Administración global y métricas del SaaS |

### Roles

| Rol | Descripción |
|---|---|
| Super Admin | Acceso global protegido a organizaciones, planes, métricas y configuración. Validado siempre en backend; nunca un interruptor visible como mecanismo de autorización |
| Owner | Administra los recursos y los miembros de su organización según el plan |
| Member | Rol comercial para equipos: disponible en PRO (hasta 5 usuarios). Permisos en la matriz siguiente (Recomendado) |
| Visitante o lead | Sin login; accede a páginas publicadas, formularios y reserva mediante endpoints públicos controlados |

### Matriz de permisos (Recomendado)

Ivan delegó esta definición el 19 de diciembre de 2026; vale hasta que indique lo contrario.

| Recurso | Super Admin | Owner | Member | Visitante o lead |
|---|---|---|---|---|
| Organización, miembros y roles | Ver y gestionar (global) | Gestionar la propia | No | No |
| Plan, suscripción y billing | Ver y gestionar (global) | Ver y gestionar el propio | No | No |
| Tarjeta, embudos, constructor y biblioteca | Sin acceso por defecto | Total | Solo ver | Solo ver lo publicado |
| Formularios | Sin acceso por defecto | Total | Solo ver | Enviar respuestas |
| Calendario | Sin acceso por defecto | Total | Citas: total; disponibilidad: solo la propia | Reservar |
| Contactos, actividades, oportunidades, ventas y pagos | Sin acceso por defecto | Total | Total | No |
| Analítica y dashboard | Métricas globales del SaaS | Los de su organización | Ver | No |
| Integraciones, dominios y claves de API | Sin acceso por defecto | Total | No | No |
| Panel Super Admin | Total | No | No | No |

**Super Admin:** no accede por defecto al contenido ni a los datos de los clientes; ve métricas globales, planes, estado de cuentas y suscripciones. Para soporte puede existir un modo excepcional, solo desde servidor, con motivo y registro en `audit_log`. **Member:** ve todos los contactos de la organización; la visibilidad por asignación queda para el futuro.

### CRM por plan (Recomendado)

Referencia: un CRM al estilo Pipedrive. Cada función se activa con una clave de `plan_entitlements` (Anexo A): mover una función de plan es cambiar un valor, no código.

| Función del CRM | FREE | STARTER | PRO |
|---|---|---|---|
| Lista de contactos y citas | Sí | Sí | Sí |
| Tablero Kanban (un pipeline con las etapas iniciales) | No | Sí | Sí |
| Notas, historial (timeline), etiquetas, actividades y tareas | No | Sí | Sí |
| Oportunidades y ventas (valor vendido) | No | Sí | Sí |
| Pagos registrados en cuotas, efectivo cobrado, saldo pendiente y vencido | No | No | Sí |
| Ficha del contacto con trazabilidad completa: Customer Journey, atribución first-touch y last-touch, formularios respondidos, citas, oportunidades, ventas y pagos | No | No | Sí |
| Varios pipelines y etapas personalizables | No | No | Sí |
| Campos personalizados | No | No | Sí |
| Asignación a responsables (hasta 5 usuarios) | No | No | Sí |
| Vistas guardadas y filtros avanzados | No | No | Sí |
| Reportes del CRM | No | No | Sí |

**Interacción principal:** al hacer clic en una tarjeta del Kanban o en un contacto se abre su ficha. En STARTER la ficha muestra datos, notas e historial; en PRO muestra además toda la trazabilidad.

**Fuera de esta fase:** automatizaciones y scoring por comportamiento (decisión previa). Si prefieres que las ventas o los pagos pasen a otro plan, se cambia un valor en `plan_entitlements`.

### Reglas de seguridad

- Las tablas de negocio llevan `organization_id` (o propiedad equivalente) y RLS en Fase B. En Fase A los repositorios filtran por organización, pero **no ofrecen seguridad real**.
- Aislamiento estricto entre organizaciones, comprobado con pruebas de dos organizaciones.
- Credenciales cifradas y accesibles solo desde backend.
- Endpoints públicos con validación, rate limiting, protección antiabuso e idempotencia.
- Auditoría de acciones administrativas y operaciones sensibles.

## 11. Modelo de Base de Datos

**El modelo completo viaja en el Anexo A (archivo aparte, versión 1.2):** tablas, campos, relaciones y permisos por tabla, con afiliados, idiomas y capacidades futuras ya previstos. El script SQL de creación se genera al iniciar la Fase B, a partir del Anexo A ya estabilizado. Los nombres de tablas están aprobados. Este campo solo resume el alcance y las reglas.

### Entidades por dominio

| Dominio | Entidades | Nota |
|---|---|---|
| Identidad y tenant | profiles, organizations, organization_members, platform_admins | `auth.users` existe solo en Fase B; en Fase A hay un usuario local simulado |
| Planes y billing | plans, plan_prices, plan_offers, plan_entitlements, subscriptions, payments, webhook_events | `payments` registra los pagos de la suscripción del SaaS |
| Tarjeta virtual | virtual_cards, card_links | Bloques y tema serializados en JSON |
| Embudos y editor | funnels, funnel_pages, page_versions, published_snapshots | JSON versionado del constructor; borrador y publicado separados |
| Biblioteca | library_resources, library_categories, library_favorites | Plantillas de página, plantillas de embudo, bloques y pop-ups en una sola tabla; el JSON del constructor se describe en el Anexo C |
| Formularios | forms, form_submissions | Respuestas y puntaje guardados |
| CRM | contacts, pipelines, pipeline_stages, contact_notes, contact_events, activities, opportunities, sales, sale_payments, tags, custom_field_definitions, saved_views | El valor económico vive en oportunidades, ventas y pagos, no en el contacto |
| Calendario | availability_rules, appointment_types, appointments, blocked_dates | Campos previstos para enlace de reunión y evento externo |
| Tracking | visitors, sessions, tracking_events, attribution | Separar eventos analíticos crudos de eventos comerciales del timeline |
| Dominios e integraciones | custom_domains, email_integrations, integraciones adicionales | Credenciales cifradas solo en Fase B, nunca en el cliente |
| Afiliados (solo tablas, sin interfaz) | affiliates, affiliate_links, referrals, referral_events, commission_rules, commissions, affiliate_payouts, payout_items (más campos de referido en organizaciones) | Detalle en el Anexo A. El PRD 1.0 indica un SQL probado en un documento separado, que debe revisarse contra el Anexo A |
| Administración | audit_log | Auditoría del Super Admin y operaciones sensibles |
| Idiomas | supported_locales, email_templates | El texto de la interfaz vive en archivos de idioma (español e inglés), no en la base de datos |

### Reglas del modelo

1. Importes en centavos con moneda.
2. `payment_provider` y `external_subscription_id` en suscripciones para no depender de un solo proveedor.
3. Las páginas del constructor se guardan como JSON versionado y tipado, con borrador y snapshots publicados.
4. Oportunidad, venta y pago son entidades separadas. Un contacto puede tener varias oportunidades y ventas.
5. Cada evento lleva una clave de idempotencia para evitar duplicados por reintentos.
6. Ningún secreto se guarda en datos accesibles al cliente.
7. Ningún límite de plan va fijado en el código: se lee de `plan_entitlements`.

### Fase A: cómo se almacena

Cada tabla es un *object store* de IndexedDB con el mismo nombre y campos, con un índice por `organization_id`. localStorage guarda únicamente la sesión simulada, la organización activa y las preferencias de interfaz. Las imágenes subidas se guardan como blobs en IndexedDB.

**Multi-tenancy futuro:** se diseña desde el día uno (varias organizaciones, varios usuarios por organización), aunque no se explote todavía.

## 12. Integraciones Necesarias

| Integración | Uso | Fase A | Estado para el primer lanzamiento |
|---|---|---|---|
| Hotmart | Cobro de la suscripción del SaaS; webhooks de compra, activación, renovación, cancelación e impago; programa nativo para las primeras ventas de afiliados | Simulador de eventos de suscripción | Necesaria |
| Resend | Email transaccional: confirmaciones y avisos | Servicio simulado (bandeja de pruebas) | Necesaria |
| Vídeo: YouTube, Vimeo, Wistia, BitTurbo, Panda Video | Vídeo embebido por URL | Funciona real (embed) | Necesaria (por URL) |
| GetResponse, ActiveCampaign, Kit, MailerLite, Brevo | Enviar contactos a listas o grupos del usuario | Servicio simulado | **Pendiente:** cuáles entran al primer lanzamiento |
| Meta Pixel y Google Analytics | Seguimiento y analítica del cliente | Solo campos de configuración | **Pendiente** |
| Google Calendar, Zoom y Google Meet | Sincronización de agenda y enlaces de reunión | No se construye | **Pendiente:** alcance por definir. El PRD 1.0 contemplaba calendario nativo sin requerir Google Calendar |
| Zapier, Make, n8n | Automatización externa mediante API y webhooks | No se construye | Fase posterior |
| Dominios | DNS real, verificación y asignación | Solo pantalla de configuración | Necesaria para planes con dominio propio (Fase B) |
| Archivos y vídeo propio | Subida de imágenes; hosting de vídeo con cuota por valorar | Blobs en IndexedDB | Imágenes sí; vídeo propio **Pendiente** |

**Límites de producto:** Scale Sales Pro no será una plataforma de email marketing ni un hosting de vídeo especializado. No habrá pasarela propia para cobrar los productos del cliente. Los pagos del SaaS se cobran con Hotmart al inicio; PayPal y Stripe son opciones futuras.

## 13. Stack Tecnológico

| Capa | Objetivo final (Documento Maestro §18) | Fase A (prototipo en Google AI Studio) |
|---|---|---|
| Framework | Next.js App Router | Next.js App Router (Decidido; Ivan confirma que Google AI Studio lo permite) |
| Lenguaje y UI | TypeScript, React, Tailwind CSS | Igual |
| Datos | Supabase PostgreSQL | IndexedDB (principal) y localStorage (datos pequeños), detrás de repositorios |
| Autenticación | Supabase Auth | Auth simulada detrás de una interfaz |
| Seguridad | RLS y autorización en servidor | Filtrado por `organization_id` en repositorios (sin seguridad real) |
| Archivos | Supabase Storage (u opción equivalente justificada) | Blobs en IndexedDB |
| Email | Resend | Servicio simulado |
| Pagos del SaaS | Hotmart | Simulador de eventos |
| Versionado | GitHub | GitHub con push y pull desde Google AI Studio (confirmado por Ivan) |
| Hosting | Vercel | Entorno de Google AI Studio; Vercel en Fase B |
| Analítica | Tracking propio (`tracking_events`) | Eventos locales |
| Idiomas | Archivos de idioma por clave (español e inglés) | Igual desde la Fase A |

**Notas del Documento Maestro:** no usar Firebase como base de datos. El prototipo en Vite es referencia funcional y visual, no código de producción para copiar sin revisión. El constructor actual es grande: se reconstruye de forma modular conservando experiencia y capacidades. Se separan UI, lógica de negocio, servicios e integraciones. El desarrollo es por bloques, con Google AI Studio inicialmente pero compatible con Claude Code, Codex u otros agentes.

**Punto por verificar:** el tamaño de proyecto que Google AI Studio maneja con coherencia; por eso se construye un bloque por sesión. **Nota técnica:** con Next.js App Router, los componentes que leen IndexedDB o localStorage deben ser de cliente (`'use client'`), porque esas APIs solo existen en el navegador; el renderizado en servidor de las páginas públicas llega en la Fase B.

## 14. Consideraciones de Escalabilidad Futura

Solo se deja previsto en el diseño; no se construye. Objetivo: que cada capacidad futura sea «activar una capa» y no «rehacer el sistema».

| Capacidad futura | Qué dejar previsto hoy | Fase (roadmap) |
|---|---|---|
| Enlace con Supabase | Repositorios con interfaz, nombres de campos iguales al SQL, exportar e importar JSON | Fase B (inmediata) |
| Programa propio de afiliados | Tablas completas (Anexo A) y campos de referido en organizaciones, sin interfaz; comisión prevista de 20 % a 30 % (por definir); la promoción de activación de STARTER es solo para ventas propias | Posterior |
| IA (AI Funnel Builder, Copy Assistant, Form Builder, Lead Scoring, créditos y límites) | Credenciales solo en backend; espacio para créditos por organización; el scoring por reglas se implementa de forma que luego pueda ampliarse. Proveedor de IA: el PRD 1.0 indicaba OpenAI API desde backend (reconfirmar) | Fase IA |
| White label y agencias | Organización con campos reservados de marca (logo, colores, dominio); multi-tenant ya activo | Fase avanzada |
| Heatmaps | Eventos de clic y scroll con `page_id` y `element_id` | Fase avanzada |
| Automatizaciones y scoring por comportamiento del CRM | El tracking y el timeline ya registran el comportamiento; sin tablas de reglas todavía | Posterior |
| Contenido en otro idioma por página o embudo | Las columnas `locale` ya existen en el modelo, sin interfaz | Futuro |
| Traducción automática del contenido del usuario | Campo de idioma y `translation_group_id` ya previstos | Fase IA |
| Workflows de setters y closers | Campo de responsable en contactos y oportunidades; rol Member ampliable | Fase avanzada |
| Más proveedores de pago (Stripe, PayPal) | `payment_provider` y `external_subscription_id` agnósticos | Futuro |
| API pública, Zapier, Make, n8n | Webhooks y eventos con claves de idempotencia | Futuro |
| Google Calendar, Zoom, Meet | Campos `meeting_url` y `external_event_id` en citas | Por definir |
| Nuevos elementos del constructor (carruseles, A/B testing) | Esquema JSON extensible con nuevos tipos de elemento sin migraciones destructivas | Solo con aprobación |
| Idiomas adicionales | El español y el inglés ya funcionan en el MVP. Para sumar otro idioma: añadir un archivo de idioma y habilitarlo en `supported_locales`, sin tocar componentes; moneda y zona horaria por organización | Futuro |
| Hosting propio de vídeo | Campo de proveedor de vídeo y cuota de almacenamiento | Por valorar |

---

## 15. UX/UI, Branding e Inspiraciones

### Branding

| Elemento | Definición |
|---|---|
| Nombre | Scale Sales Pro |
| Logo | Por ahora solo el nombre en texto, «Scale Sales Pro» (con mayúscula inicial en cada palabra), sin logotipo gráfico. Icono y favicon provisionales: «SSP» en letras blancas sobre un cuadrado negro. Diseño final **Pendiente** |
| Eslogan | **Pendiente** (opcional). Propuesta de valor de referencia: «Convierte tu presencia digital en un sistema comercial que captura prospectos, agenda citas y te ayuda a cerrar más clientes desde un solo lugar.» |
| Idioma | Un idioma por cuenta: español por defecto o inglés. Todo (interfaz, páginas públicas, emails) sale en el idioma elegido |

### Diseño

**El diseño de la aplicación lo define el Anexo B (System Branding ScaleV3), recibido el 19 de diciembre de 2026. Prevalece sobre los valores base anteriores del PRD.** Resumen:

| Elemento | Definición |
|---|---|
| Color primario | Ninguno: identidad monocromática. El acento es #181818 (claro) y #F3F3F3 (oscuro) |
| Texto principal | #0D0D0D (claro) y #EDEDED (oscuro) |
| Texto secundario | #5D5D5D (claro) y #AFAFAF (oscuro) |
| Botón primario | #181818 con texto blanco; radio de 8 px |
| Fondos | #FFFFFF, #F3F3F3 y #F9F9F9 (claro); #212121, #282828 y #303030 (oscuro) |
| Tipografías | Inter, con la fuente del sistema como respaldo; escala en el Anexo B |
| Estilo | Bordes translúcidos o anillo de 1 px, sombras difusas suaves, radios de 8, 12 y 16 px, espaciado en múltiplos de 4 px |
| Iconografía | Lucide de línea, 16 y 20 px, trazo de 1.5 px (propuesta del Anexo B) |
| Colores de estado | Información #0169CC, éxito #00692A, aviso #923B0F y error #911E1B (claro); #66B5FF, #04B84C, #E25507 y #FA423E (oscuro). Colores de los estados del CRM: Anexo B, sección 3.1 |
| Modo oscuro | Completo, junto al claro (Decidido) |

### Experiencia de usuario

Debe sentirse simple, rápida, profesional y ordenada. Constructor con la fluidez de un editor visual (cambios en tiempo real, línea guía al arrastrar, estados claros de guardado). Mobile-first en las páginas públicas.

### Inspiraciones

- **Imagen de referencia del System Brand (Anexo B):** referencia visual prioritaria de composición: barra lateral, tarjetas de métricas, gráfico, lista de embudos, biblioteca con pestañas y modo oscuro. Sus cifras y textos son ejemplos.
- **Beacons:** referencia de estilo del PRD 1.0; en lo visual manda el Anexo B.
- **Elementor Pro, Thrive Architect, ClickFunnels y Leadpages:** referencias de interacción del constructor.

No se copian marcas, logos ni textos de los productos de referencia.

## 16. Pantallas del Software

**Decisión de Ivan (19 de diciembre de 2026):** por ahora no habrá bocetos de pantallas. Se construye a partir del inventario de pantallas de esta tabla y del Anexo B (System Branding ScaleV3) y su imagen de referencia como base visual, y las pantallas se ajustan de forma iterativa. Si más adelante existen diseños, se adjuntan como un anexo nuevo. El inventario propuesto, derivado de los módulos del Documento Maestro, es:

| # | Pantalla | Qué contiene (resumen) | Bloque |
|---|---|---|---|
| 1 | Registro e inicio de sesión | Acceso, recuperación de contraseña | B0 |
| 2 | Onboarding | Perfil, primera tarjeta, checkpoint «Sistema listo» | B0, B6 |
| 3 | Dashboard | KPIs, tendencias, próximas citas, actividad, alertas | B1 |
| 4 | Editor de tarjeta virtual | Editor de bloques, vista previa móvil, estilos, QR, SEO | B6 |
| 5 | Lista de embudos | Embudos con estado y métricas; crear desde plantilla | B5 |
| 6 | Detalle de embudo | Páginas, orden, tipos, enlaces, publicar, compartir | B4, B5 |
| 7 | Constructor visual | Barra superior, panel izquierdo (página, catálogo e inspector), lienzo, navegador de estructura, ribbons, tres modos responsive (Anexo C, sección 3) | B2 |
| 8 | Biblioteca | Panel emergente dentro del constructor con pestañas Plantillas, Bloques, Pop-ups y Favoritos; incluye plantillas de embudo en la creación del embudo | B3 |
| 9 | Editor de pop-ups | Editor reducido con elementos, lienzo, inspector y árbol | B3 |
| 10 | Versiones y vista previa | Historial de versiones, restaurar, vista previa fuera del modo edición | B4 |
| 11 | Formularios | Lista y editor: campos, validaciones, lógica, pasos, reglas de puntaje y umbral | B7 |
| 12 | Configuración de calendario | Disponibilidad, tipos de cita, buffers, fechas bloqueadas, formulario previo | B8 |
| 13 | Citas | Lista y estados de las citas | B8 |
| 14 | Contactos | Lista, filtros y vistas guardadas (PRO) | B10 |
| 15 | Ficha de contacto | Datos, notas, actividades, timeline, Customer Journey, oportunidades | B9, B10 |
| 16 | Pipeline | Tablero Kanban (STARTER); varios pipelines (PRO) | B10 |
| 17 | Oportunidades, ventas y pagos | Registro de importes, moneda, método, cuotas, saldo | B10 |
| 18 | Analítica | Conversión por etapa, fuentes, funnels, tarjeta, citas, vendido frente a cobrado; reportes del CRM (PRO) | B11 |
| 19 | Integraciones y dominios | Conexiones, estado, configuración de dominios | B12 |
| 20 | Plan y facturación | Plan actual, límites, actualizar plan | B13 |
| 21 | Configuración | Perfil, organización e idioma | B0 |
| 22 | Tarjeta pública | Perfil, botones, sello según plan | B6 |
| 23 | Páginas públicas del embudo | Landing, VSL o carta, formulario, calendario de reserva, gracias, pop-ups | B5, B7, B8 |
| 24 | Importar embudo compartido | Vista previa e importación como copia independiente | B4 |
| 25 | Super Admin | Métricas del SaaS, organizaciones, planes, suscripciones, auditoría | B14 |

## 17. Modelo de Negocio

| Elemento | Definición | Estado |
|---|---|---|
| Modelo | SaaS B2B por suscripción con plan gratuito permanente (freemium) | Decidido |
| Planes | FREE, STARTER y PRO. El plan que antes se llamaba BASIC ahora es STARTER | Decidido |
| Planes visibles en el lanzamiento | Los tres: FREE, STARTER y PRO. PRO se vende sin IA ni heatmaps | Decidido por Ivan (19 de diciembre de 2026) |
| Plan gratuito | Sin prueba por días. FREE es permanente, con un tope de 500 contactos (leads) en el CRM; al llegar al tope el usuario debe pasar a STARTER | Decidido |
| Tipo de cuenta | Los tres planes se construyen y el tipo de cuenta puede cambiarse; las funciones se activan según el plan | Decidido |
| Qué limita a un plan | Solo los contactos (leads), además de embudos, páginas, formularios, dominios y usuarios. **No hay límite de citas** | Decidido |
| Forma de cobro | Mensual y anual. El anual equivale a 10 meses | Decidido |
| Oferta de activación | STARTER: USD 20 de pago único por los primeros 3 meses, luego USD 29/mes. Solo para ventas propias, no para afiliados | Decidido; reconfirmar condiciones con Hotmart |
| Método de pago | Hotmart al inicio. PayPal y Stripe son opciones futuras. Sin pasarela propia | Decidido |
| Afiliados | Programa nativo de Hotmart al inicio; programa propio en una fase posterior | Decidido |

### Precios

| Plan | Precio mensual | Precio anual |
|---|---|---|
| FREE | Gratis | — |
| STARTER | USD 29 | USD 290 (confirmado) |
| PRO | USD 79 | USD 790 |

### Límites por plan

| Límite | FREE | STARTER | PRO |
|---|---|---|---|
| Embudos | 1 | 5 | Ilimitados (uso razonable) |
| Contactos (leads) en el CRM | 500 | 5.000 | 25.000 |
| Formularios | 1 | 5 | Ilimitados |
| Páginas | 3 | 15 | Ilimitadas |
| Dominios propios | 0 | 1 | 5 |
| Usuarios | 1 | 1 | 5 |
| CRM | Lista de contactos y citas | Kanban, notas e historial | Estilo Pipedrive (ver «CRM por plan» en el campo 10) |
| Sello en la tarjeta | Obligatorio | Se puede quitar | Se puede quitar |

Los topes de contactos y la ausencia de límite de citas los definió Ivan el 19 de diciembre de 2026. El resto son valores base del PRD 1.0 y deben reconfirmarse antes de producción. Los límites viven en `plan_entitlements`, no en el código. La facturación de las suscripciones de Scale Sales Pro es distinta del registro de cobros que el cliente hace a sus propios clientes dentro del CRM.

### Reglas del tope de contactos (Recomendado)

Ivan delegó esta definición el 19 de diciembre de 2026. Objetivo: no perder nunca un lead y que llegar al tope empuje a actualizar el plan.

1. **Qué cuenta:** todo contacto guardado en el CRM (por formulario, reserva o alta manual), incluidos los archivados. Eliminar un contacto definitivamente libera cupo.
2. **Avisos:** al 80 % y al 100 % del tope.
3. **Al llegar al tope:** los leads nuevos **no se pierden**. Siguen entrando por embudos y páginas, el visitante no ve ningún error y el tracking continúa, pero el contacto queda «bloqueado»: el usuario ve cuántos esperan, no sus datos, hasta actualizar de plan o liberar cupo.
4. **Al actualizar de plan:** los contactos bloqueados se desbloquean de inmediato, empezando por los más antiguos hasta el nuevo tope.
5. **Al bajar de plan:** los contactos que exceden el tope se bloquean (los más recientes primero); no se borra nada.
6. **Citas:** sin límite por plan. Las reservas de un contacto bloqueado se conservan.
7. **Tracking:** se registra siempre en todos los planes; el plan solo controla qué ve el usuario.

## 18. Criterios de Éxito / Aceptación

El MVP está listo para el Testeo cuando se cumplan todos los criterios de la columna «Fase B». La columna «Fase A» indica qué se puede comprobar en el prototipo local.

| # | Criterio | Fase A | Fase B |
|---|---|---|---|
| 1 | Registro e inicio de sesión crean la organización con plan inicial FREE | Simulado | Real |
| 2 | Un tenant no puede leer ni modificar los datos de otro (prueba con dos organizaciones) | No verificable | Obligatorio antes de lanzar |
| 3 | Dashboard funcionando; distingue vendido, cobrado y pendiente | Sí | Sí |
| 4 | El editor permite construir, arrastrar, reordenar, duplicar, eliminar y editar en vivo | Sí | Sí |
| 5 | Escritorio, tablet y móvil funcionan, con overrides responsive que no alteran los otros | Sí | Sí |
| 6 | Páginas guardadas como estructura JSON, previsualizables y publicables en una URL | Sí (publicación simulada) | Con URL real |
| 7 | Una plantilla de página reemplaza solo con confirmación; un bloque se inserta al final sin borrar; un embudo se puede crear desde una plantilla de embudo eligiendo sus páginas | Sí | Sí |
| 8 | Pop-ups diseñables y abiertos solo desde un «Botón pop-up»; el botón normal no los abre | Sí | Sí |
| 9 | Atribución y datos del visitante se conservan durante el funnel | Sí (un navegador) | Sí |
| 10 | El formulario crea o actualiza el contacto y aplica el scoring por reglas | Sí | Sí |
| 11 | Las reservas no se duplican y se envían confirmaciones | Sí, sin concurrencia; confirmación simulada | Sí |
| 12 | El CRM refleja contactos, citas y eventos; oportunidad, venta y pago son entidades separadas | Sí | Sí |
| 13 | El tracking deduplicado alimenta las métricas y el Customer Journey | Sí | Sí |
| 14 | Los límites se aplican desde entitlements | Sí | Sí |
| 15 | Pagos: los webhooks de suscripción son idempotentes | Simulado | Sí |
| 16 | Super Admin protegido en backend | No verificable | Sí |
| 17 | Páginas públicas responsive y accesibles sin login | Sí (vista pública local) | Con URL real |
| 18 | Integraciones clave funcionando (las que entren al lanzamiento) | Simuladas | Sí |
| 19 | Ninguna pantalla accede directamente a localStorage ni a IndexedDB; todo pasa por repositorios | Sí | — |
| 20 | Exportar e importar el archivo JSON restaura todos los datos | Sí | Sí |
| 21 | Los datos locales exportados se cargan en Supabase sin renombrar campos | — | Sí |
| 22 | No hay secretos ni claves reales en el código del cliente | Sí | Sí |
| 23 | La cuenta cambia entre español e inglés y la interfaz, los textos del sistema en páginas públicas, los emails y las plantillas salen en el idioma elegido | Sí | Sí |
| 24 | Cambiar el tipo de cuenta (FREE, STARTER, PRO) activa y desactiva las funciones del plan | Sí (selector de plan) | Sí (con Hotmart) |
| 25 | En FREE, al llegar a 500 contactos los leads nuevos no se pierden: quedan bloqueados hasta actualizar el plan, con avisos al 80 % y al 100 % | Sí | Sí |
| 26 | El tracking se registra en todos los planes; el plan solo controla qué ve el usuario | Sí | Sí |
| 27 | El panel aplica el Anexo B en tema claro y oscuro, sin color de marca ni valores fuera de los tokens | Sí | Sí |

## 19. Riesgos y Supuestos

### Supuestos

1. El cliente ideal tiene los dolores descritos en el campo 3 (hipótesis; no validadas con entrevistas).
2. El cliente ideal puede pagar una suscripción mensual de USD 29 o la oferta de activación de USD 20 por tres meses.
3. Hotmart soporta el flujo de suscripciones y los webhooks que el producto necesita (por verificar con su documentación vigente).
4. Google AI Studio permite Next.js App Router y push y pull con GitHub (confirmado por Ivan); queda por verificar el tamaño de proyecto que maneja con coherencia.
5. Un prototipo local es suficiente para validar el producto antes de invertir en backend.

### Riesgos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Alcance muy amplio (16 bloques y un constructor visual grande) | No terminar el MVP | Construir por bloques, priorizar B0 a B5, aplicar el campo 7 como límite, validar pronto con usuarios |
| El constructor visual es complejo (arrastrar y soltar, responsive, deshacer) | Retrasos y errores en la pieza central | Reconstruir de forma modular, probarlo temprano, JSON versionado desde el inicio, dividir B2 en cinco sub-bloques con criterio de «listo» cada uno (Anexo C) |
| La herramienta de IA pierde coherencia en un proyecto grande | Código inconsistente entre bloques | Un bloque por sesión, repositorios con interfaz fija, Master Prompt pegado en cada sesión |
| Retrabajo al pasar de Fase A a Fase B | Costo y tiempo extra | Capa de repositorios, mismos nombres de campo que el SQL, exportar e importar JSON |
| Cuotas de almacenamiento del navegador | Fallos al guardar imágenes o muchos datos | Comprimir imágenes, avisar al acercarse al límite, usar IndexedDB para lo grande |
| Pérdida de datos locales (borrar datos del sitio, modo incógnito) | Perder el trabajo del prototipo | Exportar el JSON con frecuencia; es un prototipo, no producción |
| La seguridad real no se prueba hasta la Fase B | Falla de aislamiento entre clientes en producción | No lanzar sin pasar la prueba con dos organizaciones; RLS desde el primer día de la Fase B |
| Doble reserva con usuarios simultáneos | Citas duplicadas | Validación atómica en backend en Fase B |
| Privacidad y consentimiento del tracking sin definir | Riesgo legal y de confianza | Cerrar la decisión de consentimiento y retención antes del bloque B9 |
| Dependencia de Hotmart | Cambios de condiciones o límites | Modelo de datos agnóstico al proveedor |
| Decisiones abiertas bloquean bloques | Detener la construcción | Resolver las decisiones del apartado final antes de iniciar el bloque afectado |
| Copiar código del prototipo anterior en Vite sin revisión | Deuda técnica | Usarlo solo como referencia funcional y visual |
| Next.js App Router con datos locales: IndexedDB no existe en el servidor | Páginas que fallan o no se ven al renderizar en servidor | Componentes de datos como `'use client'`; SEO y renderizado en servidor de páginas públicas en Fase B |
| Textos sin traducir o claves faltantes en inglés | Interfaz mezclada entre idiomas | Cero texto fijo en componentes; revisión de español e inglés en B15 |
| PRO se vende sin IA ni heatmaps | Expectativas no cumplidas si el cliente espera esas funciones | Comunicar con claridad qué incluye PRO hoy y anunciar IA y heatmaps como próximas fases |
| El CRM de PRO (estilo Pipedrive) es la parte más grande de B10 | Retrasos | Construir primero el CRM base y después las capas de PRO, cada una activada por entitlements |
| Leads bloqueados por el tope pueden frustrar al usuario | Abandono antes de actualizar | Avisos al 80 % y al 100 %, mostrar cuántos leads esperan y desbloqueo inmediato al actualizar |
| Las plantillas de embudo completo exigen mucho contenido en español e inglés | Retraso en B3 o plantillas flojas | Empezar con pocas y buenas; definir los nichos con Ivan (pendiente) |
| Las propiedades marcadas como Propuesta en el Anexo C no están verificadas contra el prototipo | Diferencias con lo que Ivan espera | Revisar el Anexo C contra el prototipo antes de B2.4 |

## 20. Master Prompt (Uso Interno)

### Prompt de arranque (para pegar en Google AI Studio junto con el PRD y los Anexos A, B y C adjuntos)

```
ROL
Actúa como un solo equipo senior: arquitecto de software SaaS multi-tenant, ingeniero full-stack con buenas prácticas (TypeScript estricto, código modular y probado), especialista en bases de datos para SaaS, y experto en embudos de venta, tracking y atribución, CRM y calendarios de reserva. Vamos a construir Scale Sales Pro.

DOCUMENTOS ADJUNTOS (léelos completos antes de responder)
1. PRD: documento principal. Define qué se construye, en qué bloques, en qué orden y cuándo está listo cada uno.
2. Anexo A: modelo de base de datos (tablas, campos, relaciones y permisos).
3. Anexo B: System Branding ScaleV3 (aspecto del panel, con tokens claro y oscuro). Puede venir con una imagen de referencia: si contradice los tokens, mandan los tokens.
4. Anexo C: especificación del constructor visual (se aplica en los bloques B2, B3 y B4).
Cada anexo manda en su tema: el A en los datos, el B en el aspecto del panel, el C en el constructor y el PRD en todo lo demás. Si dos documentos se contradicen, o falta un dato, NO lo resuelvas por tu cuenta: dímelo y pregúntame.

CÓMO VAMOS A TRABAJAR
- Dos fases. Fase A (ahora): prototipo completo y funcional con Next.js App Router, TypeScript, React y Tailwind CSS, usando localStorage e IndexedDB como base de datos detrás de repositorios intercambiables, con los mismos nombres de tablas y campos del Anexo A. Fase B (después, solo cuando yo lo autorice): enlazar con Supabase. NO crees ni configures Supabase todavía, NO uses claves reales ni secretos en el cliente y NO uses Firebase. El código se versiona en GitHub (push y pull).
- Construimos por bloques, uno por vez, y yo apruebo cada uno antes de pasar al siguiente. No adelantes bloques.

TU PRIMERA RESPUESTA: SOLO UN PLAN, SIN CÓDIGO
Entrégame:
1. Qué entendiste del producto, en un máximo de diez líneas.
2. La lista de bloques en orden. El PRD define 16 bloques (B0 a B15) y divide B2 en cinco sub-bloques; confírmalo o propón cambios justificados.
3. Para cada bloque: qué entrega, qué queda simulado en la Fase A, de qué depende y cuándo está listo.
4. La arquitectura y la estructura de carpetas que propones (interfaz, lógica de negocio, servicios, repositorios, renderizador público, idiomas, tokens del branding).
5. Los riesgos técnicos y cualquier cosa de estas instrucciones que no sea posible en Google AI Studio.
6. Las preguntas que necesites que yo responda antes de empezar.
Después espera mi aprobación del plan. Solo entonces empiezas por el bloque B0.

CÓMO SE TRABAJA CADA BLOQUE
- Antes de escribir código, resume en tres líneas tu plan para ese bloque.
- Implementa solo ese bloque.
- Al terminar dime: qué implementaste, qué probaste, qué quedó simulado, qué falta y qué comprobaste de lo construido antes (que no se rompió). Luego espera mi aprobación.

REGLAS DE CALIDAD
- Código modular y tipado: separa interfaz, lógica de negocio, servicios, repositorios e integraciones. Reutiliza componentes; no dupliques código ni hagas cambios masivos innecesarios.
- Los componentes nunca acceden a localStorage ni a IndexedDB directamente: solo a través de repositorios. Con Next.js App Router, los componentes que leen o escriben datos locales son de cliente ('use client').
- Todo texto de la interfaz sale de archivos de idioma por clave (español por defecto e inglés); nunca texto fijo en componentes.
- Aplica el Anexo B en todo el panel, en tema claro y oscuro, con sus tokens. Las páginas que construye el cliente tienen su propio estilo y no usan ese branding.
- Nada de funcionalidad simulada donde debe ser real: el arrastrar y soltar, la selección, el guardado, las reglas de planes y el tracking deben funcionar de verdad en la Fase A.
- No inventes nombres de tablas, campos ni funciones de bibliotecas: si no estás seguro de que algo exista, verifica la documentación o pregúntame.
- Lo marcado como Propuesta o Recomendado puedes implementarlo, pero dime qué parte lo era. No cambies el alcance sin mi autorización. Lo que esté fuera del alcance del MVP no se construye.
- Documenta las decisiones técnicas importantes en un archivo del proyecto.
```

### Master Prompt completo

**Cómo usarlo.** Google AI Studio admite archivos adjuntos (confirmado por Ivan el 19 de diciembre de 2026). Lo normal es adjuntar el PRD y los Anexos A, B y C (y la imagen de referencia del branding) y pegar el **prompt de arranque**, que pide primero un plan de bloques para aprobarlo. El Master Prompt completo de abajo es el respaldo: si la herramienta pierde el contexto o no acepta los archivos, se pega completo, sustituyendo [ANEXO A], [ANEXO B] y [ANEXO C] por el contenido de cada anexo (el C solo hace falta para B2, B3 y B4), y se escribe al final el bloque de la sesión («BLOQUE ACTUAL: B0»).

```
Actúa como un desarrollador de software senior, experto tanto en desarrollo tradicional como en construir con herramientas de IA. Voy a construir Scale Sales Pro.

CÓMO TRABAJAREMOS
- Estás en Google AI Studio. Construimos en DOS FASES. Fase A (ahora): prototipo funcional con datos locales (localStorage e IndexedDB). Fase B (después, solo cuando yo lo autorice): enlace con Supabase. NO crees ni configures Supabase todavía y NO uses claves de API reales. El código se versiona en GitHub (push y pull).
- Construimos por bloques: 16 en total (B0 a B15), en este orden: B0 Fundaciones; B1 Shell y dashboard; B2 Motor visual (en cinco sub-bloques, B2.1 a B2.5, ver Anexo C); B3 Biblioteca y pop-ups; B4 Guardado y publicación; B5 Embudos; B6 Tarjeta virtual; B7 Formularios; B8 Calendario; B9 Tracking; B10 CRM; B11 Analítica; B12 Integraciones; B13 Billing; B14 Super Admin; B15 QA y lanzamiento. Al final de este mensaje te indicaré el BLOQUE ACTUAL. Construye solo ese bloque, no adelantes otros. Al terminar, dime qué quedó hecho, qué quedó simulado y qué falta, y espera mi aprobación.
- Si algo está marcado como pendiente o no está definido, NO lo inventes: pregúntame.
- Si algo de estas instrucciones o del stack no es posible en Google AI Studio, díselo antes de elegir una alternativa.

PRODUCTO
Scale Sales Pro es una plataforma SaaS B2B multi-tenant que integra captación, conversión, agenda, CRM y medición para coaches, consultores, mentores, profesionales independientes y negocios de servicios. Incluye tarjeta virtual tipo Linktree, embudos con constructor visual drag-and-drop, formularios con scoring por reglas, reservas de citas, CRM y tracking central con atribución, para seguir al prospecto desde la red social hasta la cita, la oportunidad, la venta y el pago. No garantiza ventas: da la infraestructura para organizar y medir el proceso.

CLIENTE IDEAL
Coaches, consultores, mentores, formadores y negocios de servicios (marketing, ventas, negocios, emprendimiento, desarrollo profesional). Profesional independiente, microempresa o pequeño negocio, normalmente una persona. Nivel tecnológico básico a avanzado, sin programar. Mercado inicial hispanohablante (Latinoamérica); interfaz en español, preparada para internacionalización.

PROBLEMA Y TRANSFORMACIÓN
Problema: el proceso de captación y conversión está fragmentado entre herramientas desconectadas, y el profesional no puede seguir a cada prospecto de punta a punta ni saber qué canal convierte.
Antes: datos dispersos, leads sin seguimiento, varias suscripciones, ninguna visibilidad por canal.
Después: un solo sistema donde cada prospecto entra, se califica, agenda, queda en el CRM con su atribución y se mide hasta la venta y el cobro.

FUNCIONALIDADES DEL MVP
1. Cuenta y multi-tenant: registro/login, organización con plan FREE, varias organizaciones y usuarios en el modelo (el plan inicial limita a 1), entitlements por plan, idioma de la cuenta (español por defecto o inglés).
2. Dashboard: KPIs, tendencias, próximas citas, actividad, alertas.
3. Constructor visual reutilizable (especificación completa en el Anexo C): lienzo, navegador de estructura sincronizado, inspector contextual, drag & drop con línea guía, secciones y columnas internas de 1 a 4 columnas, catálogo cerrado de 20 elementos (titular H1 a H4, sin elemento subtítulo), tres modos responsive con cambios independientes, estilos globales, configuración de página, deshacer y rehacer. Las páginas se guardan como JSON versionado, nunca HTML libre.
4. Biblioteca: plantillas de página (reemplazan solo con confirmación), plantillas de embudo completo (el usuario elige qué páginas incluir), bloques guardables (se insertan al final), pop-ups (se abren solo desde un Botón pop-up), favoritos; al insertar se crea una copia independiente.
5. Guardado y publicación: manual y autoguardado con debounce (este último recomendado), versiones, vista previa, publicar, borrador posterior, compartir y clonar embudos como copia independiente.
6. Embudos: páginas con nombre, tipo, posición, estado y slug; plantilla de cinco etapas (Captura, VSL/carta, Calificación, Agendamiento, Gracias) no obligatoria.
7. Tarjeta virtual mobile-first: editor de bloques, perfil, enlaces, estilos, vista previa móvil, QR, SEO, sello "Crea la tuya gratis con Scale Sales Pro" en FREE.
8. Formularios: multi-paso, inline, dos pasos, lógica condicional, scoring determinista por reglas con umbral hacia el calendario (sin IA); crean o actualizan contacto.
9. Calendario: disponibilidad, zona horaria, tipos de cita, buffers, antelación mínima, fechas bloqueadas, anti doble reserva, confirmación, estados (agendada, completada, no asistió, cancelada).
10. Tracking central: visitor_id, session_id, UTM, first/last touch, catálogo de eventos, deduplicación, Customer Journey, consentimiento.
11. CRM completo desde el inicio, con funciones activadas según el plan: FREE lista básica de contactos y citas (tope de 500 contactos); STARTER Kanban, notas e historial; PRO estilo Pipedrive (varios pipelines, ficha con trazabilidad completa, campos personalizados, asignación, vistas guardadas, reportes y pagos en cuotas; ver la tabla «CRM por plan» del PRD); actividades; oportunidades, ventas y pagos como entidades separadas.
12. Analítica: conversión por etapa, fuentes, funnels, tarjeta, citas; distingue vendido, cobrado y pendiente.
13. Billing: los tres planes (FREE, STARTER, PRO) con funciones activadas desde plan_entitlements, selector para cambiar el tipo de cuenta en Fase A, mensaje de actualización, suscripciones del SaaS con Hotmart (en Fase A, simulador de eventos), webhooks idempotentes.
14. Super Admin: organizaciones, planes, suscripciones, MRR, ARR, churn, auditoría.

EXPLÍCITAMENTE NO CONSTRUYAS
IA generativa, programa propio de afiliados (solo preparar tablas), heatmaps, white label, workflows de setters/closers, ERP, CRM corporativo, pasarela de pago propia, facturación fiscal, conciliación bancaria, cobranza automatizada, email marketing completo, hosting propio de vídeo, carruseles, animaciones, código personalizado, posicionamiento libre al píxel, pruebas A/B. No uses Firebase. Los tres planes (FREE, STARTER, PRO) se muestran en el lanzamiento; PRO no incluye IA ni heatmaps todavía. No construyas automatizaciones ni scoring por comportamiento del CRM.

FLUJO DEL USUARIO
Owner: registro -> configuración (perfil y tarjeta) -> crear embudo desde plantilla y editarlo -> configurar formulario y calendario -> publicar -> recibir leads en el CRM -> gestionar citas, oportunidades, ventas y pagos -> ver métricas -> actualizar plan al alcanzar límites.
Visitante: red social -> tarjeta -> landing -> VSL -> formulario y puntaje -> si alcanza el umbral, calendario y cita -> confirmación -> gracias -> CRM con atribución.

DASHBOARD
Resumen por periodo, próximas citas, actividad reciente, tareas, alertas (embudos sin publicar, límites). KPIs: visitantes, leads, citas, oportunidades, ventas cerradas, valor vendido, efectivo cobrado, saldo pendiente o vencido, conversión por etapa, CTR de tarjeta, inicios y envíos de formularios.

MÓDULOS, ROLES Y PERMISOS
Módulos: Dashboard, Tarjeta virtual, Embudos, Constructor visual, Biblioteca, Formularios, Calendario, CRM, Tracking, Analítica, Integraciones, Dominios y billing, Super Admin.
Roles: Super Admin (global, validado en backend), Owner (administra su organización), Member (previsto; permisos pendientes), Visitante/lead (sin login; solo páginas publicadas, formularios y reservas).

REGLAS DE ARQUITECTURA PARA LA FASE A (obligatorias)
1. Ninguna pantalla ni componente accede a localStorage ni a IndexedDB. Todo pasa por repositorios con una interfaz fija (por ejemplo ContactsRepository); ahora implementación Local, después Supabase.
2. localStorage solo para datos pequeños (sesión simulada, organización activa, preferencias de interfaz). IndexedDB para todo lo demás, incluidas las imágenes como blobs.
3. Cada tabla del modelo es un object store de IndexedDB con el mismo nombre y campos (snake_case). IDs UUID, fechas ISO 8601 UTC, importes en centavos con moneda.
4. Toda entidad de negocio lleva organization_id y los repositorios siempre filtran por organización.
5. Auth, Email, Reservas, Tracking, Billing e Integraciones se programan contra una interfaz con implementación simulada.
6. JSON de páginas con schema_version y funciones de migración.
7. Los límites de plan se leen de plan_entitlements, nunca van fijos en el código.
8. Incluye exportar e importar todos los datos en un archivo JSON.
9. Ningún secreto ni clave de API real en el código del cliente.
10. Separa UI, lógica de negocio, servicios e integraciones. Código modular por bloque.
11. Idiomas: todo texto de la interfaz sale de archivos de idioma por clave (es y en); nunca texto fijo en componentes. El idioma es uno por cuenta (español por defecto o inglés): al cambiarlo, la interfaz, los textos del sistema en páginas públicas, los emails y las plantillas salen en ese idioma. Lo que escribió el usuario no se traduce automáticamente. Guarda igualmente la columna locale en cada tabla con contenido, sin interfaz.
12. Con Next.js App Router, los componentes que leen o escriben localStorage o IndexedDB son de cliente ('use client'). El renderizado en servidor de páginas públicas llega en la Fase B.

MODELO DE BASE DE DATOS
Adjunto el modelo completo de mi base de datos (Anexo A): constrúyelo exactamente como está, respetando relaciones y permisos por rol. Incluye afiliados, idiomas y capacidades futuras, aunque todavía no tengan interfaz. [ANEXO A]
Si necesitas un campo o una tabla que no esté en el Anexo A, pregúntame antes de crearlo.

CONSTRUCTOR VISUAL (solo en los bloques B2, B3 y B4)
Sigue la especificación del constructor visual (Anexo C) exactamente: vocabulario fijo, JSON versionado, catálogo cerrado de elementos, destinos válidos de arrastre, cascada responsive y criterios de aceptación. Construye un sub-bloque por vez (B2.1, B2.2, B2.3, B2.4, B2.5) y espera mi aprobación. Lo marcado como Propuesta puedes implementarlo, pero dime qué parte era propuesta. [ANEXO C]

PANTALLAS
No hay bocetos de pantallas. Usa el inventario de pantallas del PRD y el Anexo B (System Branding ScaleV3) como base visual. Propón cada pantalla al construir su bloque y la ajustaremos juntos.

ESCALABILIDAD FUTURA (prever en el diseño, sin construir)
Enlace con Supabase; afiliados propios (solo tablas); IA con credenciales solo en backend y créditos por organización; white label (campos de marca por organización); heatmaps (eventos con page_id y element_id); responsable en contactos y oportunidades; más proveedores de pago (payment_provider y external_subscription_id); webhooks y claves de idempotencia; meeting_url y external_event_id en citas; esquema JSON extensible; idiomas adicionales añadiendo un archivo de idioma y habilitándolo en supported_locales.

INTEGRACIONES
Fase A, simuladas con la misma interfaz que las reales: Hotmart (simulador de eventos), Resend, proveedores de email (GetResponse, ActiveCampaign, Kit, MailerLite, Brevo). Vídeo embebido por URL (YouTube, Vimeo, Wistia, BitTurbo, Panda Video): real. Google Calendar, Zoom y Meet: no construir (alcance pendiente).

STACK
Objetivo final: Next.js App Router, TypeScript, React, Tailwind CSS, Supabase (PostgreSQL, Auth, RLS, Storage), Resend, GitHub, Vercel. Usa el mismo stack en la Fase A: Next.js App Router, TypeScript, React y Tailwind CSS, con datos locales en lugar de Supabase, y GitHub para el versionado. Vercel se usa en la Fase B.

ESTILO VISUAL
Aplica el Anexo B (System Branding ScaleV3) a todo el panel: identidad monocromática sin color de marca, tokens de tema claro y oscuro, tipografía Inter, bordes translúcidos, radios de 8, 12 y 16 px y sombras suaves. No inventes valores que no estén en el Anexo B. [ANEXO B] Las páginas que construye el cliente no usan este branding. Logo: por ahora solo el texto "Scale Sales Pro"; icono provisional "SSP" en letras blancas sobre un cuadrado negro. Interfaz simple, rápida y profesional. Inspiración de interacción del constructor: Elementor Pro, Thrive Architect, ClickFunnels y Leadpages. No copies marcas, logos ni textos.

MODELO DE NEGOCIO
SaaS freemium. Planes FREE, STARTER (USD 29/mes o USD 290/año) y PRO (USD 79/mes o USD 790/año). FREE es permanente, sin prueba por días, con tope de 500 contactos en el CRM; al llegar al tope se pasa a STARTER. Oferta de activación de STARTER: USD 20 pago único por los primeros 3 meses, luego USD 29/mes. Cobro con Hotmart. Límites base: embudos 1/5/ilimitados; contactos 500/5.000/25.000; formularios 1/5/ilimitados; páginas 3/15/ilimitadas; dominios 0/1/5; usuarios 1/1/5. No hay límite de citas por plan. Al llegar al tope de contactos, los leads nuevos no se pierden: quedan bloqueados hasta actualizar el plan. Precios y límites por reconfirmar: deben ser configurables y el tipo de cuenta debe poder cambiarse.

CRITERIOS DE ACEPTACIÓN
Registro y login crean la organización con plan FREE; el aislamiento entre organizaciones se verifica en Fase B; el editor construye, arrastra, reordena, duplica, elimina y edita en vivo; escritorio, tablet y móvil funcionan; las páginas se guardan como JSON y se pueden previsualizar y publicar; una plantilla reemplaza solo con confirmación y un bloque se inserta sin borrar; los pop-ups se abren solo desde un Botón pop-up; los criterios de aceptación del Anexo C se cumplen; la atribución se conserva en el funnel; el formulario crea contacto y aplica scoring; las reservas no se duplican; el CRM mantiene oportunidad, venta y pago separados; el tracking está deduplicado; el dashboard distingue vendido, cobrado y pendiente; los límites vienen de entitlements; los webhooks de suscripción son idempotentes; Super Admin protegido en backend; las páginas públicas son responsive y accesibles sin login; el idioma de la cuenta cambia entre español e inglés en interfaz, páginas públicas, emails y plantillas; el tipo de cuenta activa y desactiva funciones; al llegar al tope de contactos los leads nuevos quedan bloqueados sin perderse.

ANTES DE ESCRIBIR CÓDIGO
Resume en tres líneas tu plan de construcción del bloque (qué harás primero: modelo de datos y repositorios locales, servicios o interfaz) para que yo lo apruebe.

BLOQUE ACTUAL: [escribir aquí, por ejemplo B0]
```

---

## Anexo — Decisiones del 19 de diciembre y pendientes

### Decisiones tomadas

| # | Tema | Decisión | Estado |
|---|---|---|---|
| 1 | Precio anual de STARTER | USD 290 | Decidido |
| 2 | Límite de citas al mes | Eliminado | Decidido |
| 3 | Planes visibles en el lanzamiento | FREE, STARTER y PRO | Decidido |
| 4 | Idioma | Uno por cuenta (español por defecto o inglés); gobierna interfaz, páginas públicas, emails y plantillas | Decidido |
| 5 | Nombres de tablas del Anexo A | Aprobados | Aprobado |
| 6 | CRM de PRO | Estilo Pipedrive; tabla «CRM por plan» del campo 10 | Recomendado |
| 7 | Tope de contactos | Cuentan todos, archivados incluidos; los leads nuevos sobre el tope se bloquean sin perderse | Recomendado |
| 8 | Permisos del rol Member y acceso del Super Admin | Matriz del campo 10 | Recomendado |
| 9 | Retención, clonado de embudos y modelo de ventas y pagos | Anexo A, versión 1.1 | Recomendado |
| 10 | Titulares del constructor | Solo H1 a H4; no hay elemento «subtítulo» | Decidido |
| 11 | Constructor visual | Anexo C propio; B2 en cinco sub-bloques | Decidido |
| 12 | Pop-ups | Se abren solo desde el «Botón pop-up» | Decidido |
| 13 | Formulario SSP | Elemento que enlaza un formulario ya creado | Decidido |
| 14 | Plantillas | Una plantilla de página reemplaza el contenido de esa página con confirmación; existirán plantillas de embudo completo por nicho, con elección de páginas | Decidido |
| 15 | Cuenta regresiva y acciones del botón | Anexo C, secciones 8 y 9 | Decidido |
| 16 | Duplicar, insertar con clic | Duplicar crea la copia debajo; el clic inserta al final de la columna seleccionada (elemento) o de la página (sección) | Decidido |
| 17 | Autoguardado, historial, deshacer (50 pasos), puntos de corte 1024 y 768 | Anexo C, secciones 12 y 13 | Recomendado |
| 18 | Base visual de la aplicación | Anexo B (System Branding ScaleV3); reemplaza los valores base anteriores | Decidido |
| 19 | Páginas | El MVP solo crea embudos; al crearlos el usuario elige qué páginas incluir | Decidido |
| 20 | Formulario SSP y Calendario SSP | El Formulario SSP carga solo formularios; el Calendario SSP carga los agendamientos; los otros tres elementos de formulario son formularios reales | Decidido |
| 21 | Redes sociales | Enlaces a perfiles y botones para compartir: Facebook, Instagram, WhatsApp, LinkedIn, X y una personalizada | Decidido |
| 22 | Tema | System Branding completo, en claro y oscuro, desde B0 | Decidido |
| 23 | Inter como tipografía web | Con la fuente del sistema como respaldo | Recomendado |

«Recomendado» significa que Ivan delegó la decisión en Claude y vale hasta que indique lo contrario.

### Pendientes

| # | Pendiente | Afecta | Origen |
|---|---|---|---|
| 1 | Logotipo gráfico e icono final, y eslogan (provisional: nombre en texto e icono SSP) | Campo 15 | Anexo B |
| 2 | Matriz restante de precios vigentes, promociones, moneda y condiciones de Hotmart | B13 | Documento Maestro §23 |
| 3 | Alcance de Google Calendar, Zoom y Google Meet | B8, B12 | §23 |
| 4 | Proveedor y límites de hosting de vídeo | B12 | §23 |
| 5 | URLs por defecto, reglas de publicación, dominios y versiones | B4 | §23 |
| 6 | Aprobar el catálogo y la matriz de propiedades del Anexo C (lo marcado como Propuesta) | B2 | Anexo C |
| 7 | Qué integraciones entran al primer lanzamiento | B12 | §23 |
| 8 | Comportamiento del tracking antes del consentimiento según el país; validar con asesoría legal | B9 | §23 |
| 9 | Qué ve el lead que no alcanza el umbral del scoring | B7, B8 | Versión 1.0 de este PRD |
| 10 | Enlazar la matriz real del Paso #2 en el campo 5 | Campo 5 | Plantilla |
| 11 | Alcance en el MVP de la retención y el scroll del VSL | B11 | Documento Maestro §12 |
| 12 | SQL probado de afiliados del PRD 1.0: compararlo con el Anexo A, si Ivan lo tiene | Anexo A | PRD 1.0 |
| 13 | Plazo de gracia para borrar los datos de una organización cancelada | B0 | Anexo A |
| 14 | Resuelto el 19 de diciembre de 2026: el Formulario SSP carga formularios y el Calendario SSP carga agendamientos | B2.4, B7 | Anexo C |
| 15 | Acciones del botón adicionales: teléfono, WhatsApp, correo | B2.4 | Anexo C |
| 16 | Nichos y cantidad de plantillas de embudo iniciales (español e inglés) | B3 | Anexo C |
| 17 | Otros pendientes del constructor: verificar si Instagram permite compartir por enlace, proporciones de columnas, catálogo de fuentes, elementos permitidos en pop-ups, límites de biblioteca por plan | B2, B3 | Anexo C, sección 23 |
| 18 | Pendientes del branding: alcance móvil del panel y HTML de una pantalla real para verificar los componentes propuestos | B0, B1 | Anexo B, sección 13 |
