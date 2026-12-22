'use client';

import type {
  JsonObject,
  LibraryCategory,
  LibraryResource,
  LibraryResourceType,
} from '@/types/database';
import {
  CURRENT_SCHEMA_VERSION,
  createDefaultPageSettings,
  type ElementNode,
  type PageDocument,
  type SectionNode,
} from '@/domain/builder/schema';
import {
  DEFAULT_POPUP_SETTINGS,
  type FunnelTemplatePageEntry,
  type PopupSettings,
} from '@/domain/builder/library';
import { dbGetByKey, dbPutMany } from '@/lib/db/indexeddb';
import { nowUtc } from '@/domain/ids';

const CAT = {
  blockHeader: 'a1000000-0000-4000-8000-000000000001',
  blockOffer: 'a1000000-0000-4000-8000-000000000002',
  blockBenefits: 'a1000000-0000-4000-8000-000000000003',
  blockTrust: 'a1000000-0000-4000-8000-000000000004',
  blockConversion: 'a1000000-0000-4000-8000-000000000005',
  blockClosing: 'a1000000-0000-4000-8000-000000000006',

  tplCapture: 'a2000000-0000-4000-8000-000000000001',
  tplVsl: 'a2000000-0000-4000-8000-000000000002',
  tplQualification: 'a2000000-0000-4000-8000-000000000003',
  tplBooking: 'a2000000-0000-4000-8000-000000000004',
  tplThanks: 'a2000000-0000-4000-8000-000000000005',

  ftStandard: 'a3000000-0000-4000-8000-000000000001',
  ftSalesCoach: 'a3000000-0000-4000-8000-000000000002',
  ftFinanceCoach: 'a3000000-0000-4000-8000-000000000003',

  popCapture: 'a4000000-0000-4000-8000-000000000001',
  popOffer: 'a4000000-0000-4000-8000-000000000002',
} as const;

export const SYSTEM_LIBRARY_SEED_MARKER_ID = 'b1000000-0000-4000-8000-000000000001';

function el(
  id: string,
  type: ElementNode['type'],
  props: Record<string, unknown>,
  responsive?: ElementNode['responsive'],
): ElementNode {
  return {
    id,
    type,
    props,
    ...(responsive ? { responsive } : {}),
  };
}

function singleColSection(
  id: string,
  children: ElementNode[],
  options?: {
    bg?: string;
    paddingTop?: number;
    paddingBottom?: number;
    maxWidth?: number;
    align?: 'left' | 'center' | 'right';
    gap?: number;
  },
): SectionNode {
  return {
    id,
    type: 'section',
    props: {
      columns: 1,
      width_mode: 'boxed',
      max_width: options?.maxWidth ?? 960,
      gap: 20,
      padding: {
        top: options?.paddingTop ?? 48,
        right: 24,
        bottom: options?.paddingBottom ?? 48,
        left: 24,
      },
      background_color: options?.bg ?? '#FFFFFF',
    },
    columns: [
      {
        id: `${id}_c1`,
        type: 'column',
        props: {
          width: 100,
          align: options?.align ?? 'center',
          gap: options?.gap ?? 16,
        },
        children,
      },
    ],
  };
}

function twoColSection(
  id: string,
  leftChildren: ElementNode[],
  rightChildren: ElementNode[],
  options?: {
    bg?: string;
    paddingTop?: number;
    paddingBottom?: number;
    maxWidth?: number;
    gap?: number;
  },
): SectionNode {
  return {
    id,
    type: 'section',
    props: {
      columns: 2,
      width_mode: 'boxed',
      max_width: options?.maxWidth ?? 1040,
      gap: options?.gap ?? 28,
      stack_on_mobile: true,
      padding: {
        top: options?.paddingTop ?? 48,
        right: 24,
        bottom: options?.paddingBottom ?? 48,
        left: 24,
      },
      background_color: options?.bg ?? '#FFFFFF',
    },
    columns: [
      {
        id: `${id}_c1`,
        type: 'column',
        props: { width: 50, align: 'left', vertical_align: 'center', gap: 14 },
        children: leftChildren,
      },
      {
        id: `${id}_c2`,
        type: 'column',
        props: { width: 50, align: 'left', vertical_align: 'center', gap: 14 },
        children: rightChildren,
      },
    ],
  };
}

function threeColSection(
  id: string,
  cols: [ElementNode[], ElementNode[], ElementNode[]],
  options?: { bg?: string; maxWidth?: number },
): SectionNode {
  return {
    id,
    type: 'section',
    props: {
      columns: 3,
      width_mode: 'boxed',
      max_width: options?.maxWidth ?? 1060,
      gap: 20,
      stack_on_mobile: true,
      padding: { top: 44, right: 24, bottom: 44, left: 24 },
      background_color: options?.bg ?? '#FFFFFF',
    },
    columns: cols.map((children, idx) => ({
      id: `${id}_c${idx + 1}`,
      type: 'column' as const,
      props: {
        width: idx === 1 ? 34 : 33,
        align: 'left' as const,
        gap: 10,
        background_color: '#F3F3F3',
        padding: { top: 20, right: 20, bottom: 20, left: 20 },
      },
      children,
    })),
  };
}

function buildCategories(ts: string): LibraryCategory[] {
  const rows: Array<[string, LibraryResourceType, string, number]> = [
    [CAT.blockHeader, 'block', 'Cabecera / Header', 1],
    [CAT.blockOffer, 'block', 'Oferta / Offer', 2],
    [CAT.blockBenefits, 'block', 'Beneficios / Benefits', 3],
    [CAT.blockTrust, 'block', 'Confianza / Trust', 4],
    [CAT.blockConversion, 'block', 'Conversión / Conversion', 5],
    [CAT.blockClosing, 'block', 'Cierre / Closing', 6],

    [CAT.tplCapture, 'template', 'Captura / Capture', 1],
    [CAT.tplVsl, 'template', 'VSL / Carta', 2],
    [CAT.tplQualification, 'template', 'Calificación / Qualification', 3],
    [CAT.tplBooking, 'template', 'Agendamiento / Booking', 4],
    [CAT.tplThanks, 'template', 'Gracias / Thank you', 5],

    [CAT.ftStandard, 'funnel_template', 'General', 1],
    [CAT.ftSalesCoach, 'funnel_template', 'Coach de ventas / Sales Coach', 2],
    [CAT.ftFinanceCoach, 'funnel_template', 'Coach de finanzas / Finance Coach', 3],

    [CAT.popCapture, 'popup', 'Captura de leads / Lead Capture', 1],
    [CAT.popOffer, 'popup', 'Oferta especial / Special Offer', 2],
  ];

  return rows.map(([id, resource_type, name, position]) => ({
    id,
    organization_id: null,
    resource_type,
    name,
    position,
    created_at: ts,
    updated_at: ts,
  }));
}

interface BlockDef {
  groupId: string;
  esId: string;
  enId: string;
  categoryId: string;
  esName: string;
  enName: string;
  esDesc: string;
  enDesc: string;
  build: (locale: 'es' | 'en') => SectionNode;
}

const BLOCK_DEFS: BlockDef[] = [
  {
    groupId: 'c1000000-0000-4000-8000-000000000001',
    esId: 'b1000000-0000-4000-8000-000000000001',
    enId: 'b2000000-0000-4000-8000-000000000001',
    categoryId: CAT.blockHeader,
    esName: 'Cabecera principal',
    enName: 'Hero Header',
    esDesc: 'Titular H1, párrafo de propuesta de valor y botón principal.',
    enDesc: 'H1 headline, value proposition paragraph, and primary button.',
    build: (l) =>
      singleColSection(
        'blk_hero',
        [
          el('blk_hero_h1', 'heading', {
            text:
              l === 'es'
                ? 'Escala tus ventas con un proceso predecible'
                : 'Scale your sales with a predictable process',
            level: 1,
            align: 'center',
          }),
          el('blk_hero_p', 'paragraph', {
            text:
              l === 'es'
                ? 'Unifica captación, calificación y agenda en un solo embudo enfocado en resultados.'
                : 'Unify lead capture, qualification, and booking inside one results-driven funnel.',
            align: 'center',
            max_width: 640,
          }),
          el('blk_hero_btn', 'button', {
            text: l === 'es' ? 'Quiero saber más' : 'Learn more',
            align: 'center',
            action: { type: 'next_page' },
          }),
        ],
        { paddingTop: 64, paddingBottom: 56 },
      ),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000002',
    esId: 'b1000000-0000-4000-8000-000000000002',
    enId: 'b2000000-0000-4000-8000-000000000002',
    categoryId: CAT.blockOffer,
    esName: 'Presentación de oferta',
    enName: 'Offer Presentation',
    esDesc: 'Dos columnas con explicación clara de la oferta y vídeo explicativo.',
    enDesc: 'Two columns featuring the offer narrative and explainer video.',
    build: (l) =>
      twoColSection(
        'blk_offer',
        [
          el('blk_offer_h2', 'heading', {
            text:
              l === 'es'
                ? 'Qué incluye el programa de acompañamiento'
                : 'What is included in the coaching program',
            level: 2,
            align: 'left',
          }),
          el('blk_offer_p', 'paragraph', {
            text:
              l === 'es'
                ? 'Diseñado para negocios de servicios y consultoría que buscan agenda llena con clientes ideales sin improvisar.'
                : 'Built for service and consulting businesses that want a full calendar of ideal clients without guesswork.',
            align: 'left',
          }),
          el('blk_offer_btn', 'button', {
            text: l === 'es' ? 'Reservar llamada' : 'Book a call',
            align: 'left',
            action: { type: 'next_page' },
          }),
        ],
        [
          el('blk_offer_vid', 'video', {
            url: '',
            title: l === 'es' ? 'Vídeo de presentación' : 'Offer walkthrough video',
            aspect_ratio: '16:9',
          }),
        ],
        { bg: '#F3F3F3' },
      ),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000003',
    esId: 'b1000000-0000-4000-8000-000000000003',
    enId: 'b2000000-0000-4000-8000-000000000003',
    categoryId: CAT.blockBenefits,
    esName: 'Lista de bullets',
    enName: 'Bullet Highlights',
    esDesc: 'Beneficios concretos en formato de lista escaneable.',
    enDesc: 'Concrete benefits formatted as a scannable bullet list.',
    build: (l) =>
      singleColSection(
        'blk_bullets',
        [
          el('blk_bul_h2', 'heading', {
            text:
              l === 'es'
                ? 'Lo que vas a lograr paso a paso'
                : 'What you will achieve step by step',
            level: 2,
            align: 'left',
          }),
          el('blk_bul_list', 'bullet_list', {
            items:
              l === 'es'
                ? [
                    'Atrae prospectos calificados de manera constante.',
                    'Filtra automáticamente a quienes sí encajan con tu oferta.',
                    'Convierte conversaciones en ventas con un guion claro.',
                    'Mide exactamente qué canal genera ingresos reales.',
                  ]
                : [
                    'Attract qualified prospects consistently.',
                    'Automatically filter leads that fit your offer.',
                    'Convert conversations into sales with a clear script.',
                    'Measure exactly which channel drives real revenue.',
                  ],
            style: 'check',
          }),
        ],
        { align: 'left', maxWidth: 760 },
      ),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000004',
    esId: 'b1000000-0000-4000-8000-000000000004',
    enId: 'b2000000-0000-4000-8000-000000000004',
    categoryId: CAT.blockTrust,
    esName: 'Garantía incondicional',
    enName: 'Unconditional Guarantee',
    esDesc: 'Reduce la fricción con un compromiso claro de satisfacción.',
    enDesc: 'Reduce buying friction with a clear satisfaction commitment.',
    build: (l) =>
      singleColSection(
        'blk_guarantee',
        [
          el('blk_guar_icon', 'icon', { name: 'shield-check', size: 40, align: 'center' }),
          el('blk_guar_h3', 'heading', {
            text:
              l === 'es'
                ? 'Garantía incondicional de 30 días'
                : '30-day unconditional guarantee',
            level: 3,
            align: 'center',
          }),
          el('blk_guar_p', 'paragraph', {
            text:
              l === 'es'
                ? 'Implementa el sistema durante 30 días. Si sientes que no aporta claridad a tu proceso comercial, te devolvemos el 100% de tu inversión.'
                : 'Implement the system for 30 days. If you feel it does not bring clarity to your sales process, we refund 100% of your investment.',
            align: 'center',
            max_width: 620,
          }),
        ],
        { bg: '#F3F3F3', maxWidth: 820 },
      ),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000005',
    esId: 'b1000000-0000-4000-8000-000000000005',
    enId: 'b2000000-0000-4000-8000-000000000005',
    categoryId: CAT.blockBenefits,
    esName: 'Antes y después',
    enName: 'Before & After',
    esDesc: 'Comparativa en dos columnas que evidencia la transformación.',
    enDesc: 'Two-column comparison highlighting the transformation.',
    build: (l) =>
      twoColSection('blk_ba', [
        el('blk_ba_h3_l', 'heading', {
          text: l === 'es' ? 'Antes' : 'Before',
          level: 3,
          align: 'left',
        }),
        el('blk_ba_l', 'bullet_list', {
          items:
            l === 'es'
              ? [
                  'Leads dispersos en hojas de cálculo y chats.',
                  'Llamadas con personas fuera de tu perfil.',
                  'Sin visibilidad sobre qué anuncio vendió.',
                ]
              : [
                  'Leads scattered across spreadsheets and chats.',
                  'Calls booked with unqualified prospects.',
                  'No visibility into which ad drove revenue.',
                ],
          style: 'dot',
        }),
      ], [
        el('blk_ba_h3_r', 'heading', {
          text: l === 'es' ? 'Después' : 'After',
          level: 3,
          align: 'left',
        }),
        el('blk_ba_r', 'bullet_list', {
          items:
            l === 'es'
              ? [
                  'Un único CRM con seguimiento e historial.',
                  'Agenda reservada solo para prospectos calificados.',
                  'Atribución clara desde el clic hasta el pago.',
                ]
              : [
                  'One CRM with full history and follow-ups.',
                  'Calendar reserved strictly for qualified leads.',
                  'Clear attribution from first click to payment.',
                ],
          style: 'check',
        }),
      ]),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000006',
    esId: 'b1000000-0000-4000-8000-000000000006',
    enId: 'b2000000-0000-4000-8000-000000000006',
    categoryId: CAT.blockOffer,
    esName: 'Bonos exclusivos',
    enName: 'Bonus Stack',
    esDesc: 'Tres columnas destacando los bonos incluidos.',
    enDesc: 'Three columns showcasing the included bonuses.',
    build: (l) =>
      threeColSection('blk_bonus', [
        [
          el('blk_bon_h4_1', 'heading', {
            text: l === 'es' ? 'Bono 1 · Guiones de cierre' : 'Bonus 1 · Closing Scripts',
            level: 4,
          }),
          el('blk_bon_p1', 'paragraph', {
            text:
              l === 'es'
                ? 'Plantillas listas para conducir llamadas de diagnóstico sin presionar.'
                : 'Ready-to-use scripts for running consultative sales calls.',
          }),
        ],
        [
          el('blk_bon_h4_2', 'heading', {
            text: l === 'es' ? 'Bono 2 · Calculadora de metas' : 'Bonus 2 · Goal Calculator',
            level: 4,
          }),
          el('blk_bon_p2', 'paragraph', {
            text:
              l === 'es'
                ? 'Proyecta leads, citas y facturación mensual en segundos.'
                : 'Forecast monthly leads, bookings, and revenue in seconds.',
          }),
        ],
        [
          el('blk_bon_h4_3', 'heading', {
            text: l === 'es' ? 'Bono 3 · Checklist de lanzamiento' : 'Bonus 3 · Launch Checklist',
            level: 4,
          }),
          el('blk_bon_p3', 'paragraph', {
            text:
              l === 'es'
                ? 'Verifica cada página, enlace y seguimiento antes de publicar.'
                : 'Verify every page, link, and tracking point before launch.',
          }),
        ],
      ]),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000007',
    esId: 'b1000000-0000-4000-8000-000000000007',
    enId: 'b2000000-0000-4000-8000-000000000007',
    categoryId: CAT.blockTrust,
    esName: 'Sobre el autor',
    enName: 'About the Author',
    esDesc: 'Foto y biografía concisa para construir autoridad.',
    enDesc: 'Photo and concise bio to build authority.',
    build: (l) =>
      twoColSection(
        'blk_author',
        [
          el('blk_auth_img', 'image', {
            src: '',
            alt: l === 'es' ? 'Foto del autor' : 'Author photo',
            radius: 12,
          }),
        ],
        [
          el('blk_auth_h2', 'heading', {
            text: l === 'es' ? 'Sobre el mentor' : 'About your mentor',
            level: 2,
          }),
          el('blk_auth_p', 'paragraph', {
            text:
              l === 'es'
                ? 'Más de 10 años ayudando a consultores, coaches y equipos B2B a construir sistemas de captación y cierre medibles.'
                : 'Over 10 years helping consultants, coaches, and B2B teams build measurable lead-generation and closing systems.',
          }),
          el('blk_auth_soc', 'social_links', {
            mode: 'profile',
            align: 'left',
            items: [
              { id: 'blk_auth_soc_li', network: 'linkedin', url: 'https://linkedin.com' },
              { id: 'blk_auth_soc_ig', network: 'instagram', url: 'https://instagram.com' },
            ],
          }),
        ],
        { bg: '#F3F3F3' },
      ),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000008',
    esId: 'b1000000-0000-4000-8000-000000000008',
    enId: 'b2000000-0000-4000-8000-000000000008',
    categoryId: CAT.blockTrust,
    esName: 'Testimonios',
    enName: 'Testimonials',
    esDesc: 'Tres casos breves de clientes para reforzar prueba social.',
    enDesc: 'Three short client stories for social proof.',
    build: (l) =>
      threeColSection('blk_testi', [
        [
          el('blk_t_p1', 'paragraph', {
            text:
              l === 'es'
                ? '“Pasamos de improvisar mensajes a agendar 12 llamadas calificadas cada semana.”'
                : '“We went from ad-hoc messaging to booking 12 qualified calls every week.”',
          }),
          el('blk_t_h4_1', 'heading', {
            text: l === 'es' ? 'María G. · Consultora B2B' : 'Maria G. · B2B Consultant',
            level: 4,
          }),
        ],
        [
          el('blk_t_p2', 'paragraph', {
            text:
              l === 'es'
                ? '“Por fin sabemos exactamente cuánto vendemos y cobramos por cada campaña.”'
                : '“We finally know exactly how much we sell and collect from each campaign.”',
          }),
          el('blk_t_h4_2', 'heading', {
            text: l === 'es' ? 'Carlos R. · Director Comercial' : 'Carlos R. · Sales Director',
            level: 4,
          }),
        ],
        [
          el('blk_t_p3', 'paragraph', {
            text:
              l === 'es'
                ? '“Ordenar el proceso redujo a la mitad las reuniones con curiosos.”'
                : '“Structuring our funnel cut unqualified meetings in half.”',
          }),
          el('blk_t_h4_3', 'heading', {
            text: l === 'es' ? 'Laura P. · Coach Ejecutiva' : 'Laura P. · Executive Coach',
            level: 4,
          }),
        ],
      ]),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000009',
    esId: 'b1000000-0000-4000-8000-000000000009',
    enId: 'b2000000-0000-4000-8000-000000000009',
    categoryId: CAT.blockTrust,
    esName: 'Preguntas y respuestas',
    enName: 'Questions & Answers',
    esDesc: 'Acordeón de preguntas frecuentes para resolver objeciones.',
    enDesc: 'Accordion FAQ block to address common objections.',
    build: (l) =>
      singleColSection(
        'blk_faq',
        [
          el('blk_faq_h2', 'heading', {
            text: l === 'es' ? 'Preguntas frecuentes' : 'Frequently asked questions',
            level: 2,
            align: 'center',
          }),
          el('blk_faq_el', 'faq', {
            items:
              l === 'es'
                ? [
                    {
                      question: '¿Cuánto tiempo toma implementar el embudo?',
                      answer: 'Puedes lanzar la primera versión funcional en menos de una tarde.',
                    },
                    {
                      question: '¿Necesito saber programar?',
                      answer: 'No. Todo se edita visualmente con bloques, plantillas y estilos.',
                    },
                    {
                      question: '¿Puedo conectarlo con mi calendario?',
                      answer: 'Sí, incluye calendario nativo con disponibilidad y confirmaciones.',
                    },
                  ]
                : [
                    {
                      question: 'How long does it take to launch the funnel?',
                      answer: 'You can launch a working first version in a single afternoon.',
                    },
                    {
                      question: 'Do I need to code?',
                      answer: 'No. Everything is edited visually with blocks, templates, and styles.',
                    },
                    {
                      question: 'Can I connect it to my calendar?',
                      answer: 'Yes, it includes a native booking calendar with availability rules.',
                    },
                  ],
          }),
        ],
        { maxWidth: 780 },
      ),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000010',
    esId: 'b1000000-0000-4000-8000-000000000010',
    enId: 'b2000000-0000-4000-8000-000000000010',
    categoryId: CAT.blockConversion,
    esName: 'Urgencia con cuenta regresiva',
    enName: 'Urgency Countdown',
    esDesc: 'Bloque de escasez con cuenta regresiva y llamada a la acción.',
    enDesc: 'Scarcity section featuring a countdown timer and call to action.',
    build: (l) =>
      singleColSection(
        'blk_urgency',
        [
          el('blk_urg_h3', 'heading', {
            text:
              l === 'es'
                ? 'Esta convocatoria cierra pronto'
                : 'This cohort closes soon',
            level: 3,
            align: 'center',
          }),
          el('blk_urg_cd', 'countdown', {
            mode: 'evergreen',
            duration_minutes: 120,
            align: 'center',
            expire_action: 'message',
            expire_message:
              l === 'es' ? 'La oferta ha finalizado.' : 'This offer has ended.',
          }),
          el('blk_urg_btn', 'button', {
            text: l === 'es' ? 'Asegurar mi cupo ahora' : 'Reserve my spot now',
            align: 'center',
            action: { type: 'next_page' },
          }),
        ],
        { bg: '#F3F3F3', maxWidth: 780 },
      ),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000011',
    esId: 'b1000000-0000-4000-8000-000000000011',
    enId: 'b2000000-0000-4000-8000-000000000011',
    categoryId: CAT.blockClosing,
    esName: 'CTA de cierre',
    enName: 'Closing CTA',
    esDesc: 'Llamado final claro para dar el siguiente paso.',
    enDesc: 'Clear final call to action to take the next step.',
    build: (l) =>
      singleColSection(
        'blk_cta',
        [
          el('blk_cta_h2', 'heading', {
            text:
              l === 'es'
                ? '¿Listo para dar el siguiente paso?'
                : 'Ready to take the next step?',
            level: 2,
            align: 'center',
          }),
          el('blk_cta_p', 'paragraph', {
            text:
              l === 'es'
                ? 'Agenda una sesión de diagnóstico breve y definamos tu plan de acción.'
                : 'Book a brief diagnostic session and map out your action plan.',
            align: 'center',
            max_width: 560,
          }),
          el('blk_cta_btn', 'button', {
            text: l === 'es' ? 'Empezar ahora' : 'Get started now',
            align: 'center',
            action: { type: 'next_page' },
          }),
        ],
        { paddingTop: 56, paddingBottom: 56 },
      ),
  },
  {
    groupId: 'c1000000-0000-4000-8000-000000000012',
    esId: 'b1000000-0000-4000-8000-000000000012',
    enId: 'b2000000-0000-4000-8000-000000000012',
    categoryId: CAT.blockClosing,
    esName: 'Footer',
    enName: 'Footer',
    esDesc: 'Pie de página minimalista con separador, redes y aviso legal.',
    enDesc: 'Minimal footer with divider, social links, and legal notice.',
    build: (l) =>
      singleColSection(
        'blk_footer',
        [
          el('blk_ft_div', 'divider', { width_percent: 100, thickness: 1 }),
          el('blk_ft_soc', 'social_links', {
            mode: 'profile',
            align: 'center',
            items: [
              { id: 'blk_ft_soc_li', network: 'linkedin', url: 'https://linkedin.com' },
              { id: 'blk_ft_soc_ig', network: 'instagram', url: 'https://instagram.com' },
              { id: 'blk_ft_soc_yt', network: 'youtube', url: 'https://youtube.com' },
            ],
          }),
          el('blk_ft_p', 'paragraph', {
            text:
              l === 'es'
                ? '© 2026 Tu Marca · Todos los derechos reservados · Política de privacidad'
                : '© 2026 Your Brand · All rights reserved · Privacy Policy',
            align: 'center',
          }),
        ],
        { paddingTop: 24, paddingBottom: 28, bg: '#F3F3F3' },
      ),
  },
];

function makePageDoc(
  title: string,
  sections: SectionNode[],
): PageDocument {
  return {
    schema_version: CURRENT_SCHEMA_VERSION,
    settings: createDefaultPageSettings(title),
    sections,
  };
}

function buildPageTemplates(ts: string): LibraryResource[] {
  const createCaptureDoc = (l: 'es' | 'en', niche?: 'sales' | 'finance'): PageDocument => {
    const headlineEs =
      niche === 'sales'
        ? 'Multiplica tu tasa de cierre B2B sin llamadas en frío'
        : niche === 'finance'
          ? 'Ordena las finanzas de tu negocio y protege tu margen'
          : 'Aprende el sistema paso a paso para escalar tus ventas';
    const headlineEn =
      niche === 'sales'
        ? 'Multiply your B2B close rate without cold calling'
        : niche === 'finance'
          ? 'Organize your business finances and protect your margin'
          : 'Learn the step-by-step system to scale your sales';
    return makePageDoc(l === 'es' ? 'Captura' : 'Capture', [
      singleColSection('tpl_cap_hero', [
        el('tpl_cap_h1', 'heading', {
          text: l === 'es' ? headlineEs : headlineEn,
          level: 1,
          align: 'center',
        }),
        el('tpl_cap_p', 'paragraph', {
          text:
            l === 'es'
              ? 'Regístrate para acceder al entrenamiento gratuito y recibir la hoja de ruta.'
              : 'Register for instant access to the free training and roadmap.',
          align: 'center',
          max_width: 620,
        }),
        el('tpl_cap_form', 'form_ssp', { form_id: '', align: 'center' }),
      ]),
      BLOCK_DEFS[2].build(l),
      BLOCK_DEFS[11].build(l),
    ]);
  };

  const createVslDoc = (l: 'es' | 'en', niche?: 'sales' | 'finance'): PageDocument =>
    makePageDoc(l === 'es' ? 'VSL / Carta' : 'VSL / Sales Letter', [
      singleColSection('tpl_vsl_hero', [
        el('tpl_vsl_h1', 'heading', {
          text:
            niche === 'sales'
              ? l === 'es'
                ? 'Cómo cerrar clientes de alto valor en 30 minutos'
                : 'How to close high-ticket clients in 30 minutes'
              : niche === 'finance'
                ? l === 'es'
                  ? 'El método de 3 pasos para flujo de caja predecible'
                  : 'The 3-step method for predictable cash flow'
                : l === 'es'
                  ? 'Mira este vídeo antes de agendar tu sesión'
                  : 'Watch this short video before booking your session',
          level: 1,
          align: 'center',
        }),
        el('tpl_vsl_vid', 'video', {
          url: '',
          title: l === 'es' ? 'Clase en vídeo' : 'Video training',
          aspect_ratio: '16:9',
        }),
        el('tpl_vsl_btn', 'button', {
          text: l === 'es' ? 'Sí, quiero aplicar ahora' : 'Yes, I want to apply now',
          align: 'center',
          action: { type: 'next_page' },
        }),
      ]),
      BLOCK_DEFS[7].build(l),
      BLOCK_DEFS[8].build(l),
      BLOCK_DEFS[11].build(l),
    ]);

  const createQualificationDoc = (l: 'es' | 'en'): PageDocument =>
    makePageDoc(l === 'es' ? 'Calificación' : 'Qualification', [
      singleColSection('tpl_qual_hero', [
        el('tpl_qual_h1', 'heading', {
          text:
            l === 'es'
              ? 'Cuéntanos sobre tu negocio antes de agendar'
              : 'Tell us about your business before booking',
          level: 1,
          align: 'center',
        }),
        el('tpl_qual_p', 'paragraph', {
          text:
            l === 'es'
              ? 'Responde estas preguntas breves para confirmar si podemos ayudarte.'
              : 'Answer a few quick questions to confirm we are a great fit.',
          align: 'center',
          max_width: 600,
        }),
        el('tpl_qual_form', 'form_ssp', { form_id: '', align: 'center' }),
      ]),
      BLOCK_DEFS[11].build(l),
    ]);

  const createBookingDoc = (l: 'es' | 'en'): PageDocument =>
    makePageDoc(l === 'es' ? 'Agendamiento' : 'Booking', [
      singleColSection('tpl_book_hero', [
        el('tpl_book_h1', 'heading', {
          text:
            l === 'es'
              ? 'Elige el horario que mejor te funcione'
              : 'Pick the time slot that works best for you',
          level: 1,
          align: 'center',
        }),
        el('tpl_book_cal', 'calendar_ssp', { appointment_type_id: '' }),
      ]),
      BLOCK_DEFS[11].build(l),
    ]);

  const createThanksDoc = (l: 'es' | 'en'): PageDocument =>
    makePageDoc(l === 'es' ? 'Gracias' : 'Thank You', [
      singleColSection('tpl_thx_hero', [
        el('tpl_thx_icon', 'icon', { name: 'check-circle', size: 48, align: 'center' }),
        el('tpl_thx_h1', 'heading', {
          text:
            l === 'es'
              ? '¡Todo listo! Hemos recibido tu solicitud'
              : 'You are all set! We received your request',
          level: 1,
          align: 'center',
        }),
        el('tpl_thx_p', 'paragraph', {
          text:
            l === 'es'
              ? 'Revisa tu correo para ver los detalles de confirmación y prepárate para la sesión.'
              : 'Check your email for confirmation details and prepare for your session.',
          align: 'center',
          max_width: 580,
        }),
      ]),
      BLOCK_DEFS[11].build(l),
    ]);

  const pageSpecs: Array<{
    groupId: string;
    esId: string;
    enId: string;
    cat: string;
    esName: string;
    enName: string;
    esDesc: string;
    enDesc: string;
    builder: (l: 'es' | 'en') => PageDocument;
  }> = [
    {
      groupId: 'c2000000-0000-4000-8000-000000000001',
      esId: 'd1000000-0000-4000-8000-000000000001',
      enId: 'd2000000-0000-4000-8000-000000000001',
      cat: CAT.tplCapture,
      esName: 'Página de Captura',
      enName: 'Lead Capture Page',
      esDesc: 'Hero enfocado en conversión con formulario y lista de beneficios.',
      enDesc: 'Conversion-focused hero with form and bullet highlights.',
      builder: (l) => createCaptureDoc(l),
    },
    {
      groupId: 'c2000000-0000-4000-8000-000000000002',
      esId: 'd1000000-0000-4000-8000-000000000002',
      enId: 'd2000000-0000-4000-8000-000000000002',
      cat: CAT.tplVsl,
      esName: 'Página VSL / Carta de ventas',
      enName: 'VSL / Sales Letter Page',
      esDesc: 'Vídeo central, testimonios, preguntas frecuentes y botón al siguiente paso.',
      enDesc: 'Central video, testimonials, FAQ, and next-step button.',
      builder: (l) => createVslDoc(l),
    },
    {
      groupId: 'c2000000-0000-4000-8000-000000000003',
      esId: 'd1000000-0000-4000-8000-000000000003',
      enId: 'd2000000-0000-4000-8000-000000000003',
      cat: CAT.tplQualification,
      esName: 'Página de Calificación',
      enName: 'Qualification Page',
      esDesc: 'Filtra prospectos con un formulario SSP antes de la agenda.',
      enDesc: 'Screen leads with an SSP form before showing the calendar.',
      builder: (l) => createQualificationDoc(l),
    },
    {
      groupId: 'c2000000-0000-4000-8000-000000000004',
      esId: 'd1000000-0000-4000-8000-000000000004',
      enId: 'd2000000-0000-4000-8000-000000000004',
      cat: CAT.tplBooking,
      esName: 'Página de Agendamiento',
      enName: 'Booking Page',
      esDesc: 'Integra el calendario nativo SSP para reservar llamadas sin fricción.',
      enDesc: 'Embeds the native SSP calendar for frictionless bookings.',
      builder: (l) => createBookingDoc(l),
    },
    {
      groupId: 'c2000000-0000-4000-8000-000000000005',
      esId: 'd1000000-0000-4000-8000-000000000005',
      enId: 'd2000000-0000-4000-8000-000000000005',
      cat: CAT.tplThanks,
      esName: 'Página de Gracias',
      enName: 'Thank You Page',
      esDesc: 'Confirmación clara e instrucciones posteriores al registro o reserva.',
      enDesc: 'Clear confirmation and next-step instructions after signup or booking.',
      builder: (l) => createThanksDoc(l),
    },
  ];

  const pageTemplates: LibraryResource[] = [];
  for (const spec of pageSpecs) {
    const esDoc = spec.builder('es');
    const enDoc = spec.builder('en');
    pageTemplates.push(
      {
        id: spec.esId,
        organization_id: null,
        resource_type: 'template',
        name: spec.esName,
        description: spec.esDesc,
        category_id: spec.cat,
        locale: 'es',
        translation_group_id: spec.groupId,
        content: esDoc as unknown as JsonObject,
        schema_version: CURRENT_SCHEMA_VERSION,
        popup_settings: null,
        thumbnail_path: null,
        is_system: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: spec.enId,
        organization_id: null,
        resource_type: 'template',
        name: spec.enName,
        description: spec.enDesc,
        category_id: spec.cat,
        locale: 'en',
        translation_group_id: spec.groupId,
        content: enDoc as unknown as JsonObject,
        schema_version: CURRENT_SCHEMA_VERSION,
        popup_settings: null,
        thumbnail_path: null,
        is_system: true,
        created_at: ts,
        updated_at: ts,
      },
    );
  }

  // Build 3 Funnel Templates (ES & EN) — Propuesta (Anexo C pending #3)
  const buildFunnelPages = (
    l: 'es' | 'en',
    niche?: 'sales' | 'finance',
  ): FunnelTemplatePageEntry[] => {
    const capture = createCaptureDoc(l, niche);
    const vsl = createVslDoc(l, niche);
    const qual = createQualificationDoc(l);
    const book = createBookingDoc(l);
    const thanks = createThanksDoc(l);
    return [
      {
        key: 'capture',
        name: l === 'es' ? 'Captura' : 'Capture',
        page_type: 'landing',
        slug: l === 'es' ? 'captura' : 'capture',
        description:
          l === 'es' ? 'Página inicial de registro de leads' : 'Initial lead capture page',
        content: capture,
        settings: capture.settings!,
      },
      {
        key: 'vsl',
        name: l === 'es' ? 'VSL o carta' : 'VSL or letter',
        page_type: 'vsl',
        slug: 'vsl',
        description:
          l === 'es' ? 'Presentación en vídeo o carta de ventas' : 'Video training or sales letter',
        content: vsl,
        settings: vsl.settings!,
      },
      {
        key: 'qualification',
        name: l === 'es' ? 'Calificación' : 'Qualification',
        page_type: 'qualification',
        slug: l === 'es' ? 'calificacion' : 'qualification',
        description:
          l === 'es' ? 'Formulario de filtro y scoring' : 'Qualification & scoring form',
        content: qual,
        settings: qual.settings!,
      },
      {
        key: 'booking',
        name: l === 'es' ? 'Agendamiento' : 'Booking',
        page_type: 'scheduling',
        slug: l === 'es' ? 'agendamiento' : 'booking',
        description:
          l === 'es' ? 'Calendario nativo de reservas' : 'Native booking calendar',
        content: book,
        settings: book.settings!,
      },
      {
        key: 'thank_you',
        name: l === 'es' ? 'Gracias' : 'Thank you',
        page_type: 'thank_you',
        slug: l === 'es' ? 'gracias' : 'thank-you',
        description:
          l === 'es' ? 'Confirmación y siguientes pasos' : 'Confirmation & next steps',
        content: thanks,
        settings: thanks.settings!,
      },
    ];
  };

  const funnelSpecs: Array<{
    groupId: string;
    esId: string;
    enId: string;
    cat: string;
    esName: string;
    enName: string;
    esDesc: string;
    enDesc: string;
    niche?: 'sales' | 'finance';
  }> = [
    {
      groupId: 'c3000000-0000-4000-8000-000000000001',
      esId: 'e1000000-0000-4000-8000-000000000001',
      enId: 'e2000000-0000-4000-8000-000000000001',
      cat: CAT.ftStandard,
      esName: 'Embudo estándar (5 etapas)',
      enName: 'Standard 5-Stage Funnel',
      esDesc: 'Plantilla base con Captura, VSL o carta, Calificación, Agendamiento y Gracias.',
      enDesc: 'Base template with Capture, VSL/letter, Qualification, Booking, and Thank you.',
    },
    {
      groupId: 'c3000000-0000-4000-8000-000000000002',
      esId: 'e1000000-0000-4000-8000-000000000002',
      enId: 'e2000000-0000-4000-8000-000000000002',
      cat: CAT.ftSalesCoach,
      esName: 'Coach de ventas B2B',
      enName: 'B2B Sales Coach',
      esDesc: 'Embudo completo orientado a cierre consultivo y llamadas de diagnóstico.',
      enDesc: 'Full funnel tailored for consultative closing and diagnostic calls.',
      niche: 'sales',
    },
    {
      groupId: 'c3000000-0000-4000-8000-000000000003',
      esId: 'e1000000-0000-4000-8000-000000000003',
      enId: 'e2000000-0000-4000-8000-000000000003',
      cat: CAT.ftFinanceCoach,
      esName: 'Coach de finanzas empresariales',
      enName: 'Business Finance Coach',
      esDesc: 'Estructura preparada para asesoría financiera, orden de flujo y rentabilidad.',
      enDesc: 'Ready-made structure for financial coaching, cash flow, and margin clarity.',
      niche: 'finance',
    },
  ];

  for (const spec of funnelSpecs) {
    pageTemplates.push(
      {
        id: spec.esId,
        organization_id: null,
        resource_type: 'funnel_template',
        name: spec.esName,
        description: spec.esDesc,
        category_id: spec.cat,
        locale: 'es',
        translation_group_id: spec.groupId,
        content: {
          schema_version: CURRENT_SCHEMA_VERSION,
          pages: buildFunnelPages('es', spec.niche),
        } as unknown as JsonObject,
        schema_version: CURRENT_SCHEMA_VERSION,
        popup_settings: null,
        thumbnail_path: null,
        is_system: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: spec.enId,
        organization_id: null,
        resource_type: 'funnel_template',
        name: spec.enName,
        description: spec.enDesc,
        category_id: spec.cat,
        locale: 'en',
        translation_group_id: spec.groupId,
        content: {
          schema_version: CURRENT_SCHEMA_VERSION,
          pages: buildFunnelPages('en', spec.niche),
        } as unknown as JsonObject,
        schema_version: CURRENT_SCHEMA_VERSION,
        popup_settings: null,
        thumbnail_path: null,
        is_system: true,
        created_at: ts,
        updated_at: ts,
      },
    );
  }

  return pageTemplates;
}

function buildSystemPopups(ts: string): LibraryResource[] {
  const captureSettings: PopupSettings = { ...DEFAULT_POPUP_SETTINGS, size: 'md' };
  const offerSettings: PopupSettings = { ...DEFAULT_POPUP_SETTINGS, size: 'sm' };

  const captureDoc = (l: 'es' | 'en'): PageDocument =>
    makePageDoc(l === 'es' ? 'Captura rápida' : 'Quick Capture', [
      singleColSection(
        'pop_cap_sec',
        [
          el('pop_cap_h2', 'heading', {
            text:
              l === 'es'
                ? 'Descarga la guía gratuita'
                : 'Download the free guide',
            level: 2,
            align: 'center',
          }),
          el('pop_cap_p', 'paragraph', {
            text:
              l === 'es'
                ? 'Déjanos tus datos y te enviamos la plantilla de diagnóstico en minutos.'
                : 'Leave your details below and we will send the diagnostic template.',
            align: 'center',
          }),
          el('pop_cap_form', 'form_ssp', { form_id: '', align: 'center' }),
        ],
        { paddingTop: 28, paddingBottom: 28 },
      ),
    ]);

  const offerDoc = (l: 'es' | 'en'): PageDocument =>
    makePageDoc(l === 'es' ? 'Oferta especial' : 'Special Offer', [
      singleColSection(
        'pop_off_sec',
        [
          el('pop_off_h3', 'heading', {
            text:
              l === 'es'
                ? 'Bono rápido antes de salir'
                : 'Fast-action bonus',
            level: 3,
            align: 'center',
          }),
          el('pop_off_cd', 'countdown', {
            mode: 'evergreen',
            duration_minutes: 30,
            align: 'center',
            expire_action: 'hide',
          }),
          el('pop_off_p', 'paragraph', {
            text:
              l === 'es'
                ? 'Agenda hoy y recibe el kit de guiones de cierre sin costo extra.'
                : 'Book today and get the closing script kit at no extra cost.',
            align: 'center',
          }),
          el('pop_off_btn', 'button', {
            text: l === 'es' ? 'Ir a la agenda' : 'Go to calendar',
            align: 'center',
            action: { type: 'next_page' },
          }),
        ],
        { paddingTop: 24, paddingBottom: 24 },
      ),
    ]);

  return [
    {
      id: 'f1000000-0000-4000-8000-000000000001',
      organization_id: null,
      resource_type: 'popup',
      name: 'Pop-up de captura rápida',
      description: 'Formulario SSP compacto para abrir desde un Botón pop-up.',
      category_id: CAT.popCapture,
      locale: 'es',
      translation_group_id: 'c4000000-0000-4000-8000-000000000001',
      content: captureDoc('es') as unknown as JsonObject,
      schema_version: CURRENT_SCHEMA_VERSION,
      popup_settings: captureSettings as unknown as JsonObject,
      thumbnail_path: null,
      is_system: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: 'f2000000-0000-4000-8000-000000000001',
      organization_id: null,
      resource_type: 'popup',
      name: 'Quick capture pop-up',
      description: 'Compact SSP form triggered only from a Pop-up button.',
      category_id: CAT.popCapture,
      locale: 'en',
      translation_group_id: 'c4000000-0000-4000-8000-000000000001',
      content: captureDoc('en') as unknown as JsonObject,
      schema_version: CURRENT_SCHEMA_VERSION,
      popup_settings: captureSettings as unknown as JsonObject,
      thumbnail_path: null,
      is_system: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: 'f1000000-0000-4000-8000-000000000002',
      organization_id: null,
      resource_type: 'popup',
      name: 'Pop-up de oferta por tiempo limitado',
      description: 'Cuenta regresiva breve y botón directo al siguiente paso.',
      category_id: CAT.popOffer,
      locale: 'es',
      translation_group_id: 'c4000000-0000-4000-8000-000000000002',
      content: offerDoc('es') as unknown as JsonObject,
      schema_version: CURRENT_SCHEMA_VERSION,
      popup_settings: offerSettings as unknown as JsonObject,
      thumbnail_path: null,
      is_system: true,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: 'f2000000-0000-4000-8000-000000000002',
      organization_id: null,
      resource_type: 'popup',
      name: 'Limited-time offer pop-up',
      description: 'Short countdown timer and direct button to the next step.',
      category_id: CAT.popOffer,
      locale: 'en',
      translation_group_id: 'c4000000-0000-4000-8000-000000000002',
      content: offerDoc('en') as unknown as JsonObject,
      schema_version: CURRENT_SCHEMA_VERSION,
      popup_settings: offerSettings as unknown as JsonObject,
      thumbnail_path: null,
      is_system: true,
      created_at: ts,
      updated_at: ts,
    },
  ];
}

export async function ensureSystemLibrarySeeded(): Promise<void> {
  const existing = await dbGetByKey('library_resources', SYSTEM_LIBRARY_SEED_MARKER_ID);
  if (existing) return;

  const ts = nowUtc();
  const categories = buildCategories(ts);
  const blockResources: LibraryResource[] = [];

  for (const def of BLOCK_DEFS) {
    blockResources.push(
      {
        id: def.esId,
        organization_id: null,
        resource_type: 'block',
        name: def.esName,
        description: def.esDesc,
        category_id: def.categoryId,
        locale: 'es',
        translation_group_id: def.groupId,
        content: def.build('es') as unknown as JsonObject,
        schema_version: CURRENT_SCHEMA_VERSION,
        popup_settings: null,
        thumbnail_path: null,
        is_system: true,
        created_at: ts,
        updated_at: ts,
      },
      {
        id: def.enId,
        organization_id: null,
        resource_type: 'block',
        name: def.enName,
        description: def.enDesc,
        category_id: def.categoryId,
        locale: 'en',
        translation_group_id: def.groupId,
        content: def.build('en') as unknown as JsonObject,
        schema_version: CURRENT_SCHEMA_VERSION,
        popup_settings: null,
        thumbnail_path: null,
        is_system: true,
        created_at: ts,
        updated_at: ts,
      },
    );
  }

  const resources: LibraryResource[] = [
    ...blockResources,
    ...buildPageTemplates(ts),
    ...buildSystemPopups(ts),
  ];

  await Promise.all([
    dbPutMany('library_categories', categories),
    dbPutMany('library_resources', resources),
  ]);
}
