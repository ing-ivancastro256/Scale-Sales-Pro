import { CURRENT_SCHEMA_VERSION, createDefaultPageSettings, type PageDocument } from './schema';

export function createSampleB21Document(locale: 'es' | 'en'): PageDocument {
  const isEs = locale === 'es';
  return {
    schema_version: CURRENT_SCHEMA_VERSION,
    settings: createDefaultPageSettings(
      isEs ? 'Página de prueba — Renderizador B2.1' : 'Sample Page — Renderer B2.1',
    ),
    sections: [
      {
        id: 'sec_hero',
        type: 'section',
        props: {
          columns: 1,
          width_mode: 'boxed',
          max_width: 960,
          padding: { top: 56, right: 24, bottom: 48, left: 24 },
          background_color: '#FFFFFF',
        },
        columns: [
          {
            id: 'col_hero_1',
            type: 'column',
            props: { width: 100, align: 'center', gap: 16 },
            children: [
              {
                id: 'el_hero_h1',
                type: 'heading',
                props: {
                  text: isEs
                    ? 'Convierte visitantes en clientes con un sistema claro'
                    : 'Turn visitors into clients with a clear system',
                  level: 1,
                  align: 'center',
                },
                responsive: { mobile: { font_size: 28 } },
              },
              {
                id: 'el_hero_p',
                type: 'paragraph',
                props: {
                  text: isEs
                    ? 'Esta misma página JSON se dibuja de forma idéntica dentro del panel y en la vista pública independiente, sin cargar código del editor.'
                    : 'This exact JSON page renders identically inside the panel and in the standalone public view, with zero editor code bundled.',
                  align: 'center',
                  max_width: 640,
                },
              },
              {
                id: 'el_hero_btn',
                type: 'button',
                props: {
                  text: isEs ? 'Continuar al siguiente paso' : 'Continue to next step',
                  subtext: isEs ? 'Sin compromiso' : 'No commitment required',
                  align: 'center',
                  action: { type: 'anchor', section_id: 'sec_split' },
                },
              },
            ],
          },
        ],
      },
      {
        id: 'sec_split',
        type: 'section',
        props: {
          columns: 2,
          width_mode: 'boxed',
          max_width: 1040,
          gap: 32,
          padding: { top: 40, right: 24, bottom: 56, left: 24 },
          background_color: '#F3F3F3',
        },
        columns: [
          {
            id: 'col_split_1',
            type: 'column',
            props: { width: 50, align: 'left', vertical_align: 'center', gap: 16 },
            children: [
              {
                id: 'el_split_h2',
                type: 'heading',
                props: {
                  text: isEs
                    ? 'Secciones, columnas y columnas internas'
                    : 'Sections, columns, and inner columns',
                  level: 2,
                  align: 'left',
                },
              },
              {
                id: 'el_split_p',
                type: 'paragraph',
                props: {
                  text: isEs
                    ? 'Los titulares solo admiten niveles H1 a H4. Los estilos pertenecen a la página del cliente y son independientes del branding del panel.'
                    : 'Headings only support levels H1 through H4. Styles belong to the client page and stay decoupled from panel branding.',
                  align: 'left',
                },
              },
              {
                id: 'inner_cols_1',
                type: 'inner_columns',
                props: { columns: 2, gap: 16 },
                columns: [
                  {
                    id: 'icol_1',
                    type: 'column',
                    props: { width: 50, padding: { top: 12, right: 12, bottom: 12, left: 12 }, background_color: '#FFFFFF' },
                    children: [
                      {
                        id: 'el_ic_h4_1',
                        type: 'heading',
                        props: { text: isEs ? 'JSON versionado' : 'Versioned JSON', level: 4, align: 'left' },
                      },
                      {
                        id: 'el_ic_p_1',
                        type: 'paragraph',
                        props: { text: isEs ? 'Esquema v1 validado.' : 'Validated v1 schema.', align: 'left' },
                      },
                    ],
                  },
                  {
                    id: 'icol_2',
                    type: 'column',
                    props: { width: 50, padding: { top: 12, right: 12, bottom: 12, left: 12 }, background_color: '#FFFFFF' },
                    children: [
                      {
                        id: 'el_ic_h4_2',
                        type: 'heading',
                        props: { text: isEs ? 'Renderizador puro' : 'Pure renderer', level: 4, align: 'left' },
                      },
                      {
                        id: 'el_ic_p_2',
                        type: 'paragraph',
                        props: { text: isEs ? 'Cero lógica de edición.' : 'Zero editor logic.', align: 'left' },
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            id: 'col_split_2',
            type: 'column',
            props: { width: 50, align: 'center', vertical_align: 'center' },
            children: [
              {
                id: 'el_split_img',
                type: 'image',
                props: {
                  src: '',
                  alt: isEs ? 'Vista previa del sistema comercial' : 'Sales system preview',
                  radius: 12,
                  aspect_ratio: '4/3',
                },
              },
            ],
          },
        ],
      },
      {
        id: 'sec_unknown_demo',
        type: 'section',
        props: {
          columns: 1,
          width_mode: 'boxed',
          max_width: 960,
          padding: { top: 24, right: 24, bottom: 40, left: 24 },
          background_color: '#FFFFFF',
        },
        columns: [
          {
            id: 'col_unk_1',
            type: 'column',
            props: { width: 100, align: 'center' },
            children: [
              {
                id: 'el_future_widget',
                type: 'future_widget_v9',
                props: {},
              },
            ],
          },
        ],
      },
    ],
  };
}
