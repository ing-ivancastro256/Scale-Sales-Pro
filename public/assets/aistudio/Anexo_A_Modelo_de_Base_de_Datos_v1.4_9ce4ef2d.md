# Anexo A — Modelo de Base de Datos de Scale Sales Pro

| Campo | Detalle |
|---|---|
| Documento | Anexo A del Product Blueprint™ (PRD 1.5), campo 11 |
| Versión | 1.4 — Formulario SSP y Calendario SSP como widgets separados, embudos sin páginas independientes y estilo por defecto (Anexos B y C), 19 de diciembre de 2026 |
| Fecha | 19 de diciembre de 2026 |
| Fuente | Documento Maestro R1 (§14 a §18) y PRD 1.1 |
| Alcance | Modelo completo del MVP más las tablas previstas para afiliados, idiomas, IA y otras capacidades futuras |
| Estado del SQL | El script de creación (CREATE TABLE y políticas RLS) se genera al iniciar la Fase B, a partir de este anexo ya estabilizado por la Fase A |

**Convención de estados.** *Decidido*: figura en el Documento Maestro o lo indicó Ivan. *Aprobado*: nombre o campo propuesto que Ivan aprobó el 19 de diciembre de 2026. *Recomendado*: decisión que Ivan delegó en Claude el 19 de diciembre de 2026; vale hasta que Ivan indique lo contrario. *Reservado*: tabla que se crea en el modelo pero no tiene interfaz ni lógica en el MVP.

---

## 1. Cómo se usa este anexo en cada fase

- **Fase A (Google AI Studio):** cada tabla de este anexo es un *object store* de IndexedDB con el mismo nombre y los mismos campos. Los repositorios exponen cada tabla. localStorage solo guarda la sesión simulada, la organización activa y las preferencias de interfaz.
- **Fase B (Supabase):** se crea el SQL a partir de este anexo, se activa RLS y se importan los datos locales exportados en JSON, sin renombrar campos.
- **Regla:** si hace falta un campo o una tabla que no está aquí, se agrega primero a este anexo y después al código.

## 2. Reglas generales del modelo

### 2.1 Columnas estándar

Todas las tablas de negocio (las que pertenecen a una organización) incluyen estas columnas, que no se repiten en cada tabla de abajo:

| Columna | Tipo | Notas |
|---|---|---|
| `id` | uuid | Clave primaria. En Fase A se genera en el cliente |
| `organization_id` | uuid | Referencia a `organizations`. Base del aislamiento entre clientes. Se indica «Sin organización» en las tablas globales |
| `created_at` | timestamptz | UTC |
| `updated_at` | timestamptz | UTC; se actualiza en cada cambio |

### 2.2 Convenciones

| Tema | Regla |
|---|---|
| Nombres | `snake_case`, tablas en plural y en inglés |
| Fechas y horas | `timestamptz` en UTC; la zona horaria del usuario o de la cita se guarda aparte |
| Importes | Enteros en centavos (`bigint`) más `currency` (código ISO 4217, por ejemplo `USD`) |
| Estados y tipos | `text` con los valores permitidos indicados (restricción CHECK en Fase B) |
| JSON | `jsonb`; el JSON del constructor lleva `schema_version` |
| Idiomas | Código corto: `es`, `en`. Las tablas con contenido por idioma llevan `locale` |
| Eventos | Toda tabla de eventos lleva `idempotency_key` con restricción única por organización |
| Secretos | Nunca en tablas legibles por el cliente. Van en tablas solo de servidor (marcadas «Solo servidor») |
| Datos sensibles de pago | Los datos de cobro de afiliados son solo de servidor |

### 2.3 Idiomas (español e inglés)

- La cuenta tiene **un solo idioma** (`organizations.locale`): español por defecto o inglés. Ese idioma gobierna la interfaz, los textos del sistema en las páginas públicas (validaciones, calendario, mensajes), los emails y las plantillas que se muestran.
- Antes de iniciar sesión, el idioma elegido se recuerda en el navegador.
- El texto de la interfaz **no** vive en la base de datos: está en archivos de idioma por clave (`es`, `en`).
- Las columnas `locale` de páginas, embudos, tarjeta, formularios, tipos de cita y plantillas **se guardan desde ya** (heredan el idioma de la cuenta), pero no tienen interfaz en el MVP. Dejan lista la opción futura de contenido en otro idioma sin migrar datos.
- `supported_locales` lista los idiomas y cuáles están habilitados. Para sumar un idioma: un archivo de idioma nuevo, una fila en `supported_locales` y filas de contenido del sistema (plantillas, emails) en ese idioma.
- El contenido del sistema en varios idiomas se guarda **una fila por idioma**, unidas por `translation_group_id`.
- El contenido que escribe el usuario no se traduce automáticamente: al cambiar de idioma, lo ya escrito se conserva y se avisa al usuario. La traducción automática con IA queda para la fase de IA.

### 2.4 Permisos (resumen; se aplican con RLS en Fase B)

| Clase de tabla | Regla |
|---|---|
| **Tenant** (tienen `organization_id`) | El usuario solo accede a filas de las organizaciones donde es miembro activo. Owner: lectura y escritura. Member: ver sección 2.5 |
| **Globales de lectura** (`plans`, `plan_prices`, `plan_offers`, `plan_entitlements`, `supported_locales`, recursos del sistema) | Lectura para usuarios autenticados; escritura solo desde servidor |
| **Solo servidor** (`webhook_events`, `integration_secrets`, `audit_log` para escritura, datos de cobro de afiliados) | Sin acceso desde el cliente |
| **Públicas** (visitantes y leads) | **Recomendado:** el visitante nunca accede a las tablas directamente. Las páginas publicadas, los formularios, las reservas y el tracking pasan por endpoints de servidor con validación, rate limiting e idempotencia |
| **Super Admin** | Se valida siempre en servidor mediante la tabla `platform_admins`; no existe un interruptor visible ni un campo editable desde el cliente |

### 2.5 Permisos por rol (Recomendado)

| Grupo de tablas | Owner | Member | Super Admin |
|---|---|---|---|
| Organización, miembros, suscripción y pagos del SaaS, integraciones, dominios y claves de API | Lectura y escritura | Sin acceso | Sin acceso por defecto (ver abajo) |
| Contenido: tarjeta, embudos, páginas, versiones, formularios, biblioteca propia y archivos | Lectura y escritura | Solo lectura | Sin acceso por defecto |
| CRM: contactos, notas, actividades, oportunidades, ventas, pagos, etiquetas y campos personalizados | Lectura y escritura | Lectura y escritura | Sin acceso por defecto |
| Calendario: tipos de cita, disponibilidad y citas | Lectura y escritura | Citas: lectura y escritura; disponibilidad: solo la propia; tipos: lectura | Sin acceso por defecto |
| Tracking y analítica | Lectura (la escritura es solo de servidor) | Lectura | Solo agregados globales |
| Vistas guardadas | Propias y compartidas | Propias | — |
| Globales (planes, precios, entitlements, idiomas) | Lectura | Lectura | Escritura desde servidor |

- **Member** ve todos los contactos de la organización. La visibilidad por asignación queda reservada para el futuro (`assigned_to` ya existe).
- **Super Admin** no accede por defecto a datos de clientes. Ve métricas globales, planes, estado de cuentas y suscripciones. Un modo de soporte excepcional, solo desde servidor, exige un motivo y queda registrado en `audit_log`.
- El rol `member` es efectivo en PRO (hasta 5 usuarios). El campo `role` admite más valores en el futuro (por ejemplo, setter o closer).

### 2.6 Retención y privacidad (Recomendado)

Las cifras son recomendaciones de diseño ajustables, no requisitos legales. Conviene validarlas con asesoría legal según los países donde se venda.

| Datos | Retención recomendada |
|---|---|
| `tracking_events`, `sessions` y `visitors` sin contacto asociado | 24 meses. Después se conservan agregados y el timeline comercial |
| `visitors` asociados a un contacto | Mientras exista el contacto |
| `page_versions` | Las últimas 30 por página; los autoguardados de más de 30 días se compactan; las versiones manuales y de publicación se conservan |
| `published_snapshots` | El vigente y los anteriores necesarios para volver atrás |
| `email_log` y `webhook_events` | 12 meses |
| `audit_log` | 24 meses |
| `contacts` | Mientras exista la cuenta. Eliminar o anonimizar un contacto a petición borra sus notas y actividades y anonimiza sus eventos |
| Organización eliminada | Se borran todos sus datos (plazo de gracia por definir) |

El modelo ya guarda `consent_status` y `consent_records`. Qué se registra antes de que haya consentimiento, según el país, debe validarse con asesoría legal.

---

## 3. Identidad y tenant

### `profiles` (Sin organización)

| Campo | Tipo | Notas |
|---|---|---|
| `id` | uuid | Igual al id del usuario de autenticación (Fase B). En Fase A, usuario local |
| `email` | text | Único |
| `full_name` | text | |
| `avatar_path` | text | Ruta en el almacenamiento de archivos |
| `timezone` | text | Zona horaria IANA, por ejemplo `America/Lima` |
| `created_at`, `updated_at` | timestamptz | |

### `organizations` (Sin organización)

| Campo | Tipo | Notas |
|---|---|---|
| `id` | uuid | |
| `name` | text | |
| `slug` | text | Único |
| `status` | text | `active`, `suspended` |
| `locale` | text | **Idioma de la cuenta**: referencia a `supported_locales.code`. Por defecto `es` |
| `default_timezone` | text | |
| `default_currency` | text | Por defecto `USD` |
| `plan_id` | uuid | Plan vigente (copia de lectura rápida; la fuente de verdad es `subscriptions`) |
| `referred_by_affiliate_id` | uuid | Afiliado que trajo a esta organización. Nulo si no hay |
| `referral_code_used` | text | Código de referido con el que se registró |
| `brand_name` | text | **Reservado** (white label) |
| `brand_logo_path` | text | **Reservado** (white label) |
| `brand_primary_color` | text | **Reservado** (white label) |
| `created_at`, `updated_at` | timestamptz | |

### `organization_members`

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | uuid | Referencia a `profiles` |
| `role` | text | `owner`, `member` |
| `status` | text | `active`, `invited`, `removed` |
| `invited_email` | text | |
| `invited_at`, `joined_at` | timestamptz | |

Restricción: única por (`organization_id`, `user_id`). Una organización siempre tiene al menos un `owner` activo. (La tabla no usa `organization_id` como columna estándar aparte: es la que define la pertenencia.)

### `platform_admins` (Sin organización; Solo servidor)

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | uuid | Referencia a `profiles` |
| `created_at` | timestamptz | |

Quien aparece aquí es Super Admin. Solo se edita desde servidor.

### `supported_locales` (Sin organización)

| Campo | Tipo | Notas |
|---|---|---|
| `code` | text | Clave primaria: `es`, `en` |
| `name` | text | Nombre en inglés |
| `native_name` | text | Español, English |
| `is_enabled` | boolean | Si el usuario puede elegirlo |
| `is_default` | boolean | Solo uno en `true` (`es`) |
| `text_direction` | text | `ltr` o `rtl` (previsto para idiomas futuros) |

Datos iniciales: `es` (habilitado, por defecto) y `en` (habilitado).

## 4. Planes y billing

### `plans` (Sin organización)

| Campo | Tipo | Notas |
|---|---|---|
| `id` | uuid | |
| `code` | text | Único: `free`, `starter`, `pro` |
| `name` | text | FREE, STARTER, PRO |
| `sort_order` | integer | |
| `is_public` | boolean | Si se muestra y vende. En el lanzamiento: `true` en los tres planes |
| `is_active` | boolean | |

### `plan_prices` (Sin organización)

| Campo | Tipo | Notas |
|---|---|---|
| `plan_id` | uuid | |
| `billing_interval` | text | `month`, `year` |
| `amount_cents` | bigint | STARTER 2900 y 29000 (anual por confirmar); PRO 7900 y 79000 |
| `currency` | text | |
| `payment_provider` | text | `hotmart`, `stripe`, `paypal` |
| `external_offer_id` | text | Identificador de la oferta en el proveedor |
| `is_active` | boolean | |

### `plan_offers` (Sin organización)

Ofertas especiales, como la de activación de STARTER (USD 20 por 3 meses, luego USD 29/mes).

| Campo | Tipo | Notas |
|---|---|---|
| `plan_id` | uuid | |
| `code` | text | Por ejemplo `activation_3m` |
| `offer_amount_cents` | bigint | 2000 |
| `duration_months` | integer | 3 |
| `then_price_id` | uuid | Precio que se aplica después (`plan_prices`) |
| `own_sales_only` | boolean | `true`: no aplica a ventas de afiliados |
| `is_active` | boolean | |

### `plan_entitlements` (Sin organización)

Todo límite y función por plan vive aquí. Nada va fijo en el código.

| Campo | Tipo | Notas |
|---|---|---|
| `plan_id` | uuid | |
| `key` | text | Ver tabla de claves |
| `value_int` | integer | Para límites numéricos |
| `value_bool` | boolean | Para funciones activadas o no |
| `value_text` | text | Para valores de texto (previsto) |
| `is_unlimited` | boolean | `true`: sin tope (uso razonable) |

Restricción: única por (`plan_id`, `key`).

**Datos iniciales (topes de contactos y ausencia de límite de citas: Ivan, 19 de diciembre de 2026; el resto del PRD 1.0, por reconfirmar):**

| `key` | FREE | STARTER | PRO |
|---|---|---|---|
| `max_funnels` | 1 | 5 | ilimitado |
| `max_contacts` | 500 | 5.000 | 25.000 |
| `max_pages` | 3 | 15 | ilimitado |
| `max_forms` | 1 | 5 | ilimitado |
| `max_custom_domains` | 0 | 1 | 5 |
| `max_users` | 1 | 1 | 5 |
| `can_remove_card_badge` | no | sí | sí |
| `advanced_forms` | no | sí | sí |
| `crm_kanban` | no | sí | sí |
| `crm_notes_activities_tags` | no | sí | sí |
| `crm_opportunities_sales` | no | sí | sí |
| `crm_payments` | no | no | sí |
| `crm_customer_journey` | no | no | sí |
| `crm_multiple_pipelines` | no | no | sí |
| `crm_custom_fields` | no | no | sí |
| `crm_assignment` | no | no | sí |
| `crm_saved_views` | no | no | sí |
| `crm_reports` | no | no | sí |
| `ai_credits_monthly` | Reservado | Reservado | Reservado |

No existe clave de citas al mes: las citas no tienen tope por plan. Las funciones del CRM por plan se detallan en el PRD (campo 10, «CRM por plan»). Las funciones del CRM se registran siempre; el plan solo controla qué ve el usuario.

### `subscriptions`

| Campo | Tipo | Notas |
|---|---|---|
| `plan_id` | uuid | |
| `status` | text | `pending`, `active`, `past_due`, `canceled`, `expired` |
| `billing_interval` | text | `month`, `year` |
| `payment_provider` | text | `hotmart`, `stripe`, `paypal`, `manual` |
| `external_subscription_id` | text | Identificador en el proveedor |
| `external_customer_ref` | text | |
| `offer_id` | uuid | Referencia a `plan_offers` si se usó una oferta |
| `current_period_start`, `current_period_end` | timestamptz | |
| `cancel_at_period_end` | boolean | |
| `canceled_at` | timestamptz | |
| `referred_by_affiliate_id` | uuid | Copia para calcular comisiones |

Restricción: única por (`payment_provider`, `external_subscription_id`).

### `payments`

Pagos de la suscripción del SaaS (no confundir con `sale_payments`, los cobros que el cliente registra a sus propios clientes).

| Campo | Tipo | Notas |
|---|---|---|
| `subscription_id` | uuid | |
| `amount_cents` | bigint | |
| `currency` | text | |
| `status` | text | `paid`, `failed`, `refunded`, `chargeback` |
| `payment_provider` | text | |
| `external_payment_id` | text | |
| `paid_at` | timestamptz | |

Restricción: única por (`payment_provider`, `external_payment_id`).

### `webhook_events` (Sin organización; Solo servidor)

Garantiza que los webhooks de suscripción sean idempotentes.

| Campo | Tipo | Notas |
|---|---|---|
| `provider` | text | |
| `external_event_id` | text | |
| `event_type` | text | Compra, activación, renovación, cancelación, impago |
| `payload` | jsonb | |
| `status` | text | `received`, `processed`, `failed` |
| `received_at`, `processed_at` | timestamptz | |

Restricción: única por (`provider`, `external_event_id`).

### `usage_counters` — Reservado

No se usa en el MVP: los topes se calculan con consultas de conteo, que con los topes definidos (500 a 25.000 contactos) son baratas. Se agrega más adelante si hace falta rendimiento.

## 5. Afiliados (solo tablas, sin interfaz) — Reservado

Cubre el programa propio de afiliados de una fase posterior. Al inicio se usa el programa nativo de Hotmart; estas tablas permiten migrar sin rediseñar. Comisión prevista: 20 % a 30 %, por definir. La oferta de activación de STARTER es solo para ventas propias.

### `affiliates`

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | uuid | Usuario que actúa como afiliado |
| `code` | text | Código de referido, único |
| `status` | text | `pending`, `active`, `suspended` |
| `source` | text | `hotmart`, `own` |
| `external_affiliate_ref` | text | Identificador en Hotmart si aplica |
| `payout_method` | text | |
| `payout_details` | jsonb | **Solo servidor**: datos de cobro |

### `affiliate_links`

| Campo | Tipo | Notas |
|---|---|---|
| `affiliate_id` | uuid | |
| `code` | text | |
| `target_url` | text | |
| `campaign` | text | |
| `is_active` | boolean | |

### `commission_rules`

| Campo | Tipo | Notas |
|---|---|---|
| `scope` | text | `global`, `plan`, `affiliate` |
| `plan_id` | uuid | Si el alcance es `plan` |
| `affiliate_id` | uuid | Si el alcance es `affiliate` |
| `commission_type` | text | `recurring`, `one_time` |
| `rate_percent` | numeric | |
| `duration_months` | integer | Para comisiones recurrentes; nulo = mientras dure la suscripción |
| `is_active` | boolean | |

### `referrals`

| Campo | Tipo | Notas |
|---|---|---|
| `affiliate_id` | uuid | |
| `referral_link_id` | uuid | |
| `referred_organization_id` | uuid | Organización referida |
| `source` | text | `link`, `code`, `hotmart` |
| `visitor_id` | uuid | Visitante que hizo clic, para atribución |
| `status` | text | `pending`, `converted`, `void` |
| `attributed_at` | timestamptz | |

### `referral_events`

| Campo | Tipo | Notas |
|---|---|---|
| `affiliate_id` | uuid | |
| `referral_id` | uuid | |
| `event_type` | text | `click`, `signup`, `subscription_started`, `payment`, `refund` |
| `visitor_id` | uuid | |
| `occurred_at` | timestamptz | |
| `metadata` | jsonb | |
| `idempotency_key` | text | Único |

### `commissions`

| Campo | Tipo | Notas |
|---|---|---|
| `affiliate_id` | uuid | |
| `referral_id` | uuid | |
| `subscription_id` | uuid | |
| `payment_id` | uuid | Pago del SaaS que origina la comisión |
| `rule_id` | uuid | Regla aplicada |
| `base_amount_cents` | bigint | |
| `rate_percent` | numeric | |
| `amount_cents` | bigint | |
| `currency` | text | |
| `commission_type` | text | `recurring`, `one_time` |
| `status` | text | `pending`, `approved`, `paid`, `void` |
| `available_at` | timestamptz | Fecha desde la que se puede pagar |

### `affiliate_payouts`

| Campo | Tipo | Notas |
|---|---|---|
| `affiliate_id` | uuid | |
| `amount_cents` | bigint | |
| `currency` | text | |
| `method` | text | |
| `status` | text | `pending`, `processing`, `paid`, `failed` |
| `period_start`, `period_end` | date | |
| `paid_at` | timestamptz | |
| `external_reference` | text | |

### `payout_items`

| Campo | Tipo | Notas |
|---|---|---|
| `payout_id` | uuid | |
| `commission_id` | uuid | Única: una comisión se paga una sola vez |

## 6. Tarjeta virtual

### `virtual_cards`

| Campo | Tipo | Notas |
|---|---|---|
| `slug` | text | Único global (URL pública) |
| `status` | text | `draft`, `published` |
| `title` | text | |
| `subtitle` | text | |
| `bio` | text | |
| `avatar_path` | text | |
| `cover_path` | text | Portada opcional |
| `theme_settings` | jsonb | Fondos, colores, fuentes, forma de botones, espaciado, ancho y alineación. Con `schema_version` |
| `seo_title`, `seo_description` | text | |
| `og_image_path` | text | Imagen para redes |
| `show_badge` | boolean | Sello «Crea la tuya gratis con Scale Sales Pro». Obligatorio en FREE |
| `custom_domain_id` | uuid | |
| `locale` | text | |
| `published_at` | timestamptz | |

### `card_links`

| Campo | Tipo | Notas |
|---|---|---|
| `card_id` | uuid | |
| `block_type` | text | `link`, `social`, `whatsapp`, `email`, `phone`, `web`, `funnel`, `video`, `separator`, `promo_text`, `cta` |
| `label` | text | |
| `url` | text | |
| `funnel_id` | uuid | Si el botón lleva a un embudo |
| `config` | jsonb | Mensaje de WhatsApp, estilo individual del botón, etc. |
| `position` | integer | |
| `is_visible` | boolean | |

## 7. Embudos y editor

### `funnels`

| Campo | Tipo | Notas |
|---|---|---|
| `name` | text | |
| `slug` | text | |
| `status` | text | `draft`, `published`, `archived` |
| `description` | text | |
| `locale` | text | |
| `custom_domain_id` | uuid | |
| `source_resource_id` | uuid | Plantilla de embudo (`funnel_template`) de la biblioteca de la que nació |
| `cloned_from_funnel_id` | uuid | Si es una copia importada |
| `published_at` | timestamptz | |

### `funnel_shares`

Enlace para compartir un embudo; el destinatario lo previsualiza e importa como copia independiente.

| Campo | Tipo | Notas |
|---|---|---|
| `funnel_id` | uuid | |
| `token` | text | Único |
| `is_active` | boolean | |
| `expires_at` | timestamptz | |
| `import_count` | integer | |

**Qué se copia al importar un embudo (Recomendado):**

| Se copia | No se copia |
|---|---|
| Páginas y su contenido (JSON), orden, tipos y estilos | Credenciales e integraciones conectadas |
| Definición de formularios (campos, lógica y reglas de puntaje) | Dominios propios |
| Pop-ups usados y configuración de página (SEO) | Contactos, respuestas de formularios y citas |
| Imágenes usadas (se duplican en el almacenamiento del destinatario y cuentan para su espacio) | Datos comerciales, eventos de tracking, métricas e identificadores de píxeles del dueño original |
| Los elementos de calendario se importan sin conectar | Tipos de cita y disponibilidad: el destinatario conecta los suyos |

Todo lo copiado es independiente del original. Tras importar, el sistema indica qué elementos deben conectarse (calendario, formularios, píxeles).

### `funnel_pages`

| Campo | Tipo | Notas |
|---|---|---|
| `funnel_id` | uuid | |
| `name` | text | Editable |
| `page_type` | text | `landing`, `vsl`, `qualification`, `scheduling`, `thank_you`, `custom` |
| `position` | integer | |
| `slug` | text | Único dentro del embudo |
| `status` | text | `draft`, `published` |
| `locale` | text | Idioma de la página y de los textos del sistema que muestra |
| `settings` | jsonb | SEO, ancho de lienzo, fondo, tipografías, tracking, estilos globales |
| `draft_content` | jsonb | Estructura del constructor (página → secciones → columnas → elementos o columnas internas). Formato en el Anexo C, sección 4 |
| `schema_version` | integer | Versión del esquema del JSON |
| `published_snapshot_id` | uuid | Último publicado |

### `page_versions`

Historial de versiones recuperables (separado de deshacer y rehacer).

| Campo | Tipo | Notas |
|---|---|---|
| `page_id` | uuid | |
| `version_number` | integer | |
| `content` | jsonb | |
| `schema_version` | integer | |
| `source` | text | `autosave`, `manual`, `restore`, `publish` |
| `label` | text | |
| `created_by` | uuid | |

### `published_snapshots`

Lo que ven los visitantes. Los cambios posteriores quedan como borrador hasta volver a publicar.

| Campo | Tipo | Notas |
|---|---|---|
| `page_id` | uuid | |
| `content` | jsonb | |
| `schema_version` | integer | |
| `published_by` | uuid | |
| `published_at` | timestamptz | |

### `style_presets`

Estilos globales reutilizables (colores, fuentes, escalas tipográficas).

| Campo | Tipo | Notas |
|---|---|---|
| `name` | text | |
| `colors` | jsonb | |
| `fonts` | jsonb | |
| `type_scale` | jsonb | |

## 8. Biblioteca

### `library_resources`

Una sola tabla para plantillas de página, plantillas de embudo, bloques y pop-ups. Las filas del sistema tienen `organization_id` nulo.

| Campo | Tipo | Notas |
|---|---|---|
| `organization_id` | uuid | Nulo = recurso del sistema |
| `resource_type` | text | `template` (plantilla de página), `funnel_template` (plantilla de embudo completo), `block`, `popup` |
| `name` | text | |
| `description` | text | |
| `category_id` | uuid | Referencia a `library_categories` |
| `locale` | text | |
| `translation_group_id` | uuid | Une las versiones en distintos idiomas |
| `content` | jsonb | Estructura del constructor. En `funnel_template`: lista ordenada de páginas (nombre, tipo y estructura de cada una), para que el usuario elija cuáles incluir al crear el embudo |
| `schema_version` | integer | |
| `popup_settings` | jsonb | Solo pop-ups: tamaño y comportamiento (cierre, fondo). El pop-up no tiene disparo propio: se abre solo desde un elemento «Botón pop-up» de la página, que guarda el `id` del pop-up |
| `thumbnail_path` | text | |
| `is_system` | boolean | |

Al insertar un recurso en una página se crea una copia independiente: no queda enlace con el original.

### `library_categories`

Las plantillas de embudo se organizan por nicho (por ejemplo, coach de ventas o coach de finanzas; nichos por definir).

| Campo | Tipo | Notas |
|---|---|---|
| `organization_id` | uuid | Nulo = del sistema |
| `resource_type` | text | |
| `name` | text | |
| `position` | integer | |

### `library_favorites`

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | uuid | |
| `resource_id` | uuid | |

Restricción: única por (`user_id`, `resource_id`).

### `media_assets`

| Campo | Tipo | Notas |
|---|---|---|
| `storage_path` | text | Fase A: clave del blob en IndexedDB. Fase B: ruta en Storage |
| `file_name` | text | |
| `mime_type` | text | |
| `size_bytes` | bigint | |
| `width`, `height` | integer | |
| `uploaded_by` | uuid | |

## 9. Formularios

### `forms`

| Campo | Tipo | Notas |
|---|---|---|
| `name` | text | |
| `form_type` | text | `basic`, `inline`, `two_step`, `multi_step`. El «formulario SSP» no es un tipo de formulario: es un widget del constructor que conecta un formulario ya creado, incluidas las encuestas de calificación (Anexo C, sección 5). El elemento guarda solo el `id` del formulario. El «Calendario SSP» conecta un `appointment_types` |
| `status` | text | `draft`, `published` |
| `locale` | text | Idioma de validaciones y mensajes |
| `definition` | jsonb | Campos, validaciones, pasos y lógica condicional. Con `schema_version` |
| `scoring_rules` | jsonb | Reglas de puntaje determinista (sin IA) |
| `qualification_threshold` | integer | Puntaje mínimo para pasar al calendario |
| `on_submit` | jsonb | Acciones: crear o actualizar contacto, mensaje, redirección |
| `schema_version` | integer | |

### `form_submissions`

| Campo | Tipo | Notas |
|---|---|---|
| `form_id` | uuid | |
| `contact_id` | uuid | |
| `funnel_id`, `page_id` | uuid | Dónde se envió |
| `visitor_id`, `session_id` | uuid | |
| `answers` | jsonb | |
| `score` | integer | |
| `is_qualified` | boolean | |
| `attribution_snapshot` | jsonb | UTM y fuente al momento del envío |
| `locale` | text | |
| `idempotency_key` | text | Único por organización |
| `submitted_at` | timestamptz | |

## 10. CRM

### `contacts`

| Campo | Tipo | Notas |
|---|---|---|
| `first_name`, `last_name` | text | |
| `email` | text | Único por organización (sin distinguir mayúsculas) cuando existe |
| `phone` | text | |
| `company` | text | |
| `country` | text | |
| `locale` | text | Idioma del contacto (para emails) |
| `status` | text | `new`, `contacted`, `qualified`, `appointment_scheduled`, `no_show`, `won`, `lost` |
| `pipeline_id`, `stage_id` | uuid | Posición en el Kanban (STARTER y PRO) |
| `source` | text | |
| `score` | integer | Puntaje del formulario |
| `assigned_to` | uuid | Responsable (**previsto** para setters y closers) |
| `visitor_id` | uuid | Primer visitante asociado |
| `custom_fields` | jsonb | |
| `marketing_consent` | boolean | |
| `consent_at` | timestamptz | |
| `last_activity_at` | timestamptz | |
| `is_locked_by_plan` | boolean | `true` cuando el contacto entró por encima del tope del plan: se conserva, pero sus datos no se ven hasta actualizar. Ver «Tope de contactos» |
| `archived_at` | timestamptz | Contacto archivado. **Los archivados cuentan para el tope**; eliminar definitivamente libera cupo |

El valor económico **no** vive en el contacto: está en oportunidades, ventas y pagos.

#### Tope de contactos (Recomendado)

- Cuenta todo contacto guardado, incluidos los archivados. Eliminarlo definitivamente libera cupo.
- Al llegar al tope (`max_contacts`), los leads nuevos **no se pierden**: se guardan con `is_locked_by_plan = true`. El visitante no ve ningún error y el tracking continúa.
- Un contacto bloqueado muestra al usuario solo el conteo de los que esperan, no sus datos, hasta actualizar de plan o liberar cupo.
- Al actualizar, se desbloquean empezando por los más antiguos hasta el nuevo tope. Al bajar de plan, los que exceden el tope se bloquean (los más recientes primero); no se borra nada.
- Avisos al 80 % y al 100 % del tope. El tracking se registra siempre; el plan solo controla qué se ve.
- Las citas no tienen tope por plan.


### `pipelines` y `pipeline_stages`

| Tabla | Campos |
|---|---|
| `pipelines` | `name`, `is_default` |
| `pipeline_stages` | `pipeline_id`, `name`, `key`, `position`, `color`, `is_won` (boolean), `is_lost` (boolean) |

Los estados iniciales (nuevo, contactado, calificado, cita agendada, no asistió, ganado, perdido) se crean como etapas del pipeline por defecto.

### `contact_notes`

| Campo | Tipo | Notas |
|---|---|---|
| `contact_id` | uuid | |
| `author_user_id` | uuid | |
| `body` | text | |

### `contact_events` (timeline comercial)

Eventos comerciales visibles en la ficha. Se mantienen separados de los eventos analíticos crudos de `tracking_events`.

| Campo | Tipo | Notas |
|---|---|---|
| `contact_id` | uuid | |
| `event_type` | text | `contact_created`, `form_submitted`, `appointment_booked`, `opportunity_created`, `sale_won`, `payment_received`, `activity_logged`, etc. |
| `occurred_at` | timestamptz | |
| `payload` | jsonb | |
| `tracking_event_id` | uuid | Evento origen, si existe |

### `activities`

| Campo | Tipo | Notas |
|---|---|---|
| `contact_id` | uuid | |
| `opportunity_id` | uuid | Opcional |
| `activity_type` | text | `call`, `message`, `meeting`, `note`, `task`, `follow_up`, `proposal` |
| `title` | text | |
| `description` | text | |
| `due_at` | timestamptz | |
| `completed_at` | timestamptz | |
| `assigned_to` | uuid | |

### `opportunities`

| Campo | Tipo | Notas |
|---|---|---|
| `contact_id` | uuid | Un contacto puede tener varias |
| `name` | text | |
| `pipeline_id`, `stage_id` | uuid | |
| `product_name` | text | Producto o servicio |
| `expected_amount_cents` | bigint | |
| `currency` | text | |
| `status` | text | `open`, `won`, `lost` |
| `lost_reason` | text | |
| `closed_at` | timestamptz | |
| `assigned_to` | uuid | |
| `appointment_id` | uuid | Cita que la originó, si existe |
| `custom_fields` | jsonb | Campos personalizados (PRO) |

Una reserva **no** crea automáticamente una oportunidad con importe.

### `sales`

| Campo | Tipo | Notas |
|---|---|---|
| `contact_id` | uuid | |
| `opportunity_id` | uuid | Nulo si es una venta directa; única cuando existe: una oportunidad ganada genera una sola venta |
| `product_name` | text | |
| `total_amount_cents` | bigint | Valor vendido |
| `currency` | text | |
| `status` | text | `open`, `partial`, `paid`, `canceled`. «Vencida» se calcula al consultar; no se guarda |
| `sold_at` | timestamptz | |

### `sale_payments`

Cuotas programadas y pagos recibidos de una venta. Con ellas se calcula efectivo cobrado y saldo pendiente o vencido.

| Campo | Tipo | Notas |
|---|---|---|
| `sale_id` | uuid | |
| `installment_number` | integer | |
| `amount_cents` | bigint | |
| `currency` | text | |
| `method` | text | Transferencia, efectivo, tarjeta, proveedor, etc. |
| `due_date` | date | |
| `paid_at` | timestamptz | |
| `status` | text | `scheduled`, `paid`, `void`. «Vencido» es una cuota programada con fecha de vencimiento pasada; se calcula al consultar |
| `external_provider` | text | Si viene de un proveedor o webhook |
| `external_payment_id` | text | |
| `notes` | text | |

#### Reglas de reportes de ventas y pagos (Recomendado)

- **Valor vendido:** suma de `sales.total_amount_cents` de las ventas no canceladas, por `sold_at`.
- **Efectivo cobrado:** suma de los `sale_payments` pagados, por `paid_at`.
- **Saldo pendiente:** suma de las cuotas programadas sin pagar. **Vencido:** las que ya pasaron su fecha de vencimiento.
- **Monedas:** cada venta guarda su moneda; el dashboard muestra los totales por moneda, sin conversión, en el MVP.
- **Oportunidades:** una oportunidad ganada genera una venta; también se puede registrar una venta directa sin oportunidad.

### `tags` y `contact_tags`

| Tabla | Campos |
|---|---|
| `tags` | `name`, `color` |
| `contact_tags` | `contact_id`, `tag_id` (única por pareja) |

### `custom_field_definitions` (nueva en la versión 1.1)

Campos personalizados del CRM (PRO). Los valores se guardan en `contacts.custom_fields` y `opportunities.custom_fields`.

| Campo | Tipo | Notas |
|---|---|---|
| `entity_type` | text | `contact`, `opportunity` |
| `key` | text | Único por organización y tipo |
| `label` | text | |
| `field_type` | text | `text`, `number`, `date`, `select`, `boolean` |
| `options` | jsonb | Opciones, si es `select` |
| `position` | integer | |
| `is_active` | boolean | |

### `saved_views` (nueva en la versión 1.1)

Vistas guardadas y filtros avanzados (PRO).

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | uuid | Quien la creó |
| `entity_type` | text | `contact`, `opportunity` |
| `name` | text | |
| `filters` | jsonb | |
| `sort` | jsonb | |
| `is_shared` | boolean | Visible para los demás usuarios de la organización |

## 11. Calendario

### `appointment_types`

| Campo | Tipo | Notas |
|---|---|---|
| `name` | text | |
| `slug` | text | |
| `duration_minutes` | integer | |
| `buffer_before_minutes`, `buffer_after_minutes` | integer | |
| `min_notice_minutes` | integer | Antelación mínima |
| `max_days_ahead` | integer | |
| `location_type` | text | `video`, `phone`, `in_person`, `custom` |
| `meeting_provider` | text | `none`, `google_meet`, `zoom` (alcance pendiente) |
| `pre_form_id` | uuid | Formulario previo |
| `locale` | text | Idioma de la página de reserva y de los emails |
| `is_active` | boolean | |

### `availability_rules`

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | uuid | Anfitrión |
| `appointment_type_id` | uuid | Opcional: regla específica de un tipo |
| `weekday` | integer | 0 a 6 |
| `start_time`, `end_time` | time | |
| `timezone` | text | |
| `is_active` | boolean | |

### `blocked_dates`

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | uuid | |
| `starts_at`, `ends_at` | timestamptz | |
| `reason` | text | |

### `appointments`

| Campo | Tipo | Notas |
|---|---|---|
| `appointment_type_id` | uuid | |
| `contact_id` | uuid | |
| `host_user_id` | uuid | |
| `starts_at`, `ends_at` | timestamptz | |
| `invitee_timezone` | text | |
| `status` | text | `scheduled`, `completed`, `no_show`, `canceled` |
| `cancel_reason` | text | |
| `meeting_url` | text | Previsto para Meet o Zoom |
| `external_event_id` | text | Previsto para Google Calendar |
| `funnel_id`, `page_id` | uuid | |
| `visitor_id`, `session_id` | uuid | |
| `form_submission_id` | uuid | |
| `idempotency_key` | text | Único por organización |

**Anti doble reserva:** el mismo anfitrión no puede tener dos citas `scheduled` que se superpongan en el tiempo. En Fase B se resuelve en base de datos (restricción de exclusión por rango de tiempo; conviene verificar la sintaxis y la extensión necesaria en la documentación actual de Supabase y PostgreSQL) y en el servidor. En Fase A se resuelve con una transacción de IndexedDB, válida solo para un navegador.

## 12. Tracking y atribución

### `visitors`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | uuid | Es el `visitor_id` |
| `first_seen_at`, `last_seen_at` | timestamptz | |
| `contact_id` | uuid | Se asocia cuando se identifica al visitante |
| `device_type` | text | |
| `country_approx` | text | Solo si el consentimiento lo permite |
| `consent_status` | text | `unknown`, `granted`, `denied` |

### `sessions`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | uuid | Es el `session_id` |
| `visitor_id` | uuid | |
| `started_at`, `ended_at` | timestamptz | |
| `referrer` | text | |
| `landing_url` | text | |
| `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content` | text | |
| `device_type`, `browser` | text | |

### `tracking_events`

Eventos analíticos crudos.

| Campo | Tipo | Notas |
|---|---|---|
| `event_name` | text | Catálogo de abajo |
| `visitor_id`, `session_id` | uuid | |
| `contact_id` | uuid | Cuando el visitante ya está identificado |
| `occurred_at` | timestamptz | |
| `url` | text | |
| `referrer` | text | |
| `card_id`, `funnel_id`, `page_id` | uuid | |
| `element_id` | text | Id del elemento del constructor (por ejemplo, el botón pulsado en `button_clicked`); **previsto** también para heatmaps |
| `properties` | jsonb | |
| `source` | text | `client`, `server` |
| `idempotency_key` | text | Único por organización |

**Catálogo de eventos de referencia:** `card_viewed`, `card_link_clicked`, `page_viewed`, `funnel_started`, `video_progressed`, `form_started`, `form_submitted`, `qualification_completed`, `calendar_viewed`, `appointment_booked`, `appointment_cancelled`, `appointment_attended`, `button_clicked` (propuesto), `popup_opened` (propuesto), `countdown_expired` (propuesto), `contact_created`, `opportunity_created`, `activity_logged`, `sale_won`, `payment_received`.

### `attribution`

| Campo | Tipo | Notas |
|---|---|---|
| `contact_id` | uuid | |
| `touch_type` | text | `first`, `last` |
| `visitor_id`, `session_id` | uuid | |
| `source`, `medium`, `campaign`, `term`, `content` | text | |
| `referrer` | text | |
| `landing_page` | text | |
| `touched_at` | timestamptz | |

Regla: la atribución `first` nunca se sobrescribe; la `last` se actualiza.

### `consent_records`

| Campo | Tipo | Notas |
|---|---|---|
| `visitor_id` | uuid | |
| `contact_id` | uuid | |
| `consent_type` | text | `analytics`, `marketing` |
| `granted` | boolean | |
| `policy_version` | text | |
| `recorded_at` | timestamptz | |

La política de retención de eventos está pendiente de definir.

## 13. Integraciones, dominios y emails

### `custom_domains`

| Campo | Tipo | Notas |
|---|---|---|
| `domain` | text | Único global |
| `status` | text | `pending`, `verified`, `active`, `failed` |
| `verification_token` | text | |
| `target_type` | text | `card`, `funnel` |
| `target_id` | uuid | |
| `verified_at` | timestamptz | |

### `integrations`

Cubre proveedores de email marketing, calendario, reuniones, píxeles y automatización.

| Campo | Tipo | Notas |
|---|---|---|
| `provider` | text | `getresponse`, `activecampaign`, `kit`, `mailerlite`, `brevo`, `google_calendar`, `zoom`, `google_meet`, `meta_pixel`, `google_analytics`, `zapier`, `make`, `n8n` |
| `status` | text | `disconnected`, `connected`, `error` |
| `config` | jsonb | Configuración **sin** secretos (por ejemplo, la lista de destino) |
| `connected_at` | timestamptz | |

### `integration_secrets` (Solo servidor)

| Campo | Tipo | Notas |
|---|---|---|
| `integration_id` | uuid | |
| `encrypted_credentials` | text | Cifradas. Nunca llegan al navegador |

### `email_templates`

Una fila por idioma. Las del sistema tienen `organization_id` nulo.

| Campo | Tipo | Notas |
|---|---|---|
| `organization_id` | uuid | Nulo = del sistema |
| `template_key` | text | Por ejemplo `appointment_confirmation`, `appointment_canceled` |
| `locale` | text | |
| `translation_group_id` | uuid | |
| `subject` | text | |
| `body` | text | |
| `is_system` | boolean | |

### `email_log`

| Campo | Tipo | Notas |
|---|---|---|
| `template_key` | text | |
| `to_email` | text | |
| `contact_id` | uuid | |
| `status` | text | `queued`, `sent`, `failed` |
| `provider_message_id` | text | |
| `sent_at` | timestamptz | |

### `api_keys` y `outbound_webhooks` — Reservado

Para la API pública y las automatizaciones externas (Zapier, Make, n8n).

| Tabla | Campos |
|---|---|
| `api_keys` | `name`, `key_hash`, `last4`, `scopes` (jsonb), `last_used_at`, `revoked_at` |
| `outbound_webhooks` | `url`, `events` (jsonb), `secret_ref`, `is_active` |

## 14. Administración y futuro

### `audit_log`

| Campo | Tipo | Notas |
|---|---|---|
| `organization_id` | uuid | Nulo en acciones globales |
| `actor_user_id` | uuid | |
| `action` | text | |
| `entity_type`, `entity_id` | text, uuid | |
| `before`, `after` | jsonb | |
| `ip_address` | text | |
| `created_at` | timestamptz | |

Escritura solo desde servidor. Lectura: Super Admin.

### `ai_credit_ledger` — Reservado (fase de IA)

Libro de créditos de IA por organización para el límite de uso.

| Campo | Tipo | Notas |
|---|---|---|
| `delta` | integer | Positivo: compra o recarga mensual; negativo: consumo |
| `reason` | text | `monthly_grant`, `purchase`, `usage` |
| `feature` | text | Qué función de IA lo consumió |
| `reference_id` | uuid | |

Las claves de proveedores de IA viven solo en servidor.

---

## 15. Relaciones principales

| Relación | Tipo |
|---|---|
| `organizations` — `organization_members` — `profiles` | Muchos a muchos |
| `organizations` — `subscriptions` — `plans` | Una organización tiene suscripciones a un plan; el plan tiene muchos entitlements y precios |
| `organizations` → `virtual_cards`, `funnels`, `forms`, `contacts`, `appointment_types`, `integrations`, `custom_domains` | Uno a muchos |
| `virtual_cards` → `card_links` → `funnels` | Un botón puede llevar a un embudo |
| `funnels` → `funnel_pages` → `page_versions`, `published_snapshots` | Uno a muchos |
| `forms` → `form_submissions` → `contacts` | Un envío crea o actualiza un contacto |
| `contacts` → `opportunities` → `sales` → `sale_payments` | Un contacto puede tener varias oportunidades y ventas |
| `contacts` → `appointments` ← `appointment_types` | |
| `visitors` → `sessions` → `tracking_events`; `visitors` ↔ `contacts` | El visitante se asocia al contacto al identificarse |
| `contacts` → `attribution` (first y last) | |
| `affiliates` → `affiliate_links`, `referrals`, `commissions`, `affiliate_payouts` | |
| `referrals` → `organizations` (referida); `commissions` → `payments` | La comisión nace de un pago de la suscripción |
| `library_resources` ↔ `library_favorites` ↔ `profiles` | |
| `custom_field_definitions` → `contacts.custom_fields` y `opportunities.custom_fields`; `saved_views` → `profiles` | Campos personalizados y vistas guardadas (PRO) |

## 16. Índices recomendados

Además de la clave primaria y de `organization_id` en toda tabla de negocio:

| Tabla | Índice |
|---|---|
| `contacts` | (`organization_id`, `email`), (`organization_id`, `status`), (`organization_id`, `created_at`) |
| `tracking_events` | (`organization_id`, `occurred_at`), (`organization_id`, `visitor_id`), única (`organization_id`, `idempotency_key`) |
| `appointments` | (`host_user_id`, `starts_at`), (`organization_id`, `status`) |
| `funnel_pages` | única (`funnel_id`, `slug`) |
| `virtual_cards`, `custom_domains` | Únicos globales por `slug` y `domain` |
| `subscriptions`, `payments` | Únicos por (`payment_provider`, id externo) |
| `webhook_events` | única (`provider`, `external_event_id`) |
| `plan_entitlements` | única (`plan_id`, `key`) |

## 17. Datos iniciales

| Datos | Contenido |
|---|---|
| `supported_locales` | `es` (por defecto) y `en` |
| `plans` | `free`, `starter`, `pro` |
| `plan_prices` y `plan_offers` | Precios del campo 17 del PRD y oferta de activación de STARTER |
| `plan_entitlements` | Tabla de la sección 4 |
| `pipelines` y `pipeline_stages` | Pipeline por defecto con los siete estados iniciales |
| `library_resources` y `library_categories` | Plantillas y bloques iniciales del sistema, en español e inglés. Bloques: cabecera, presentación de oferta, bullets, garantía incondicional, antes/después, bonos, sobre el autor, testimonios, preguntas y respuestas, urgencia, CTA de cierre y footer |
| `email_templates` | Emails de confirmación y aviso de citas, en español e inglés |
| `style_presets` | Estilo por defecto de una página nueva del cliente (Anexo B, sección 9) |

## 18. Orden de creación en la Fase B

1. Globales: `supported_locales`, `plans`, `plan_prices`, `plan_offers`, `plan_entitlements`.
2. Identidad: `profiles`, `organizations`, `organization_members`, `platform_admins`.
3. Billing: `subscriptions`, `payments`, `webhook_events`.
4. Afiliados (completo, sin interfaz).
5. Contenido: `custom_domains`, `media_assets`, `virtual_cards`, `card_links`, `funnels`, `funnel_pages`, `page_versions`, `published_snapshots`, `style_presets`, `funnel_shares`, biblioteca.
6. Formularios y CRM: `forms`, `contacts`, `pipelines`, `pipeline_stages`, `form_submissions`, notas, eventos, actividades, `opportunities`, `sales`, `sale_payments`, `tags`, `custom_field_definitions`, `saved_views`.
7. Calendario: `appointment_types`, `availability_rules`, `blocked_dates`, `appointments`.
8. Tracking: `visitors`, `sessions`, `tracking_events`, `attribution`, `consent_records`.
9. Integraciones y emails: `integrations`, `integration_secrets`, `email_templates`, `email_log`, `api_keys`, `outbound_webhooks`.
10. Administración y reservadas: `audit_log`, `usage_counters`, `ai_credit_ledger`.
11. Políticas RLS, datos iniciales y prueba de aislamiento con dos organizaciones.

## 19. Decisiones del modelo (19 de diciembre de 2026)

Ivan aprobó los nombres de este anexo y delegó el resto en Claude. Las decisiones «Recomendado» valen hasta que Ivan indique lo contrario.

| # | Tema | Decisión | Estado |
|---|---|---|---|
| 1 | Nombres de tablas y campos | Todos los nombres propuestos quedan aprobados | Aprobado |
| 2 | Límite de citas al mes | Eliminado; no existe la clave `max_appointments_per_month` | Decidido |
| 3 | Qué cuenta para el tope de contactos | Todo contacto guardado, incluidos los archivados; eliminar definitivamente libera cupo | Recomendado |
| 4 | Qué pasa al llegar al tope | Los leads nuevos no se pierden; quedan bloqueados (`is_locked_by_plan`) hasta actualizar | Recomendado |
| 5 | Permisos del rol Member | Sección 2.5 | Recomendado |
| 6 | Acceso del Super Admin a datos de clientes | Ninguno por defecto; modo soporte excepcional con registro | Recomendado |
| 7 | Retención y privacidad | Sección 2.6; validar con asesoría legal | Recomendado |
| 8 | Clonado de embudos | Tabla de la sección 7 | Recomendado |
| 9 | Oportunidades, ventas, pagos y reportes | Sección 10 | Recomendado |
| 10 | Campos del CRM de PRO | `custom_field_definitions`, `saved_views`, varios pipelines y asignación | Recomendado |
| 11 | Idioma | Uno por cuenta; columnas `locale` guardadas, sin interfaz | Decidido |
| 12 | Plantillas de embudo completo | Nuevo `resource_type` = `funnel_template`; el embudo guarda en `source_resource_id` de cuál nació | Decidido |
| 13 | Pop-ups | Se abren solo desde un «Botón pop-up»; `popup_settings` sin disparo | Decidido |
| 14 | Formulario SSP y Calendario SSP | Son widgets del constructor, no un `form_type`: el primero conecta un formulario ya creado y el segundo, un tipo de cita (`appointment_types`) | Decidido |
| 15 | Eventos del constructor | `button_clicked`, `popup_opened` y `countdown_expired` propuestos en el catálogo de tracking | Recomendado |
| 16 | Páginas | En el MVP solo existen páginas dentro de un embudo (`funnel_pages.funnel_id` obligatorio); no hay páginas independientes | Decidido |

### Pendientes reales

| # | Pendiente | Quién |
|---|---|---|
| 1 | SQL probado de afiliados del PRD 1.0: compararlo con la sección 5, si existe | Ivan (opcional) |
| 2 | Qué se registra antes del consentimiento según el país | Asesoría legal |
| 3 | Plazo de gracia para borrar los datos de una organización cancelada | Ivan |
