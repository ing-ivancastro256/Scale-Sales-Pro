import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { AppProviders } from '@/components/providers/app-providers';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Scale Sales Pro',
  description:
    'Plataforma SaaS multi-tenant para embudos de venta, tarjeta virtual, formularios, calendario, CRM y tracking con atribución.',
  openGraph: {
    title: 'Scale Sales Pro',
    description:
      'Plataforma SaaS multi-tenant para embudos de venta, tarjeta virtual, formularios, calendario, CRM y tracking con atribución.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Scale Sales Pro',
    description:
      'Plataforma SaaS multi-tenant para embudos de venta, tarjeta virtual, formularios, calendario, CRM y tracking con atribución.',
  },
};

const themeInitScript = `
(function() {
  try {
    var pref = localStorage.getItem('ssp_theme') || 'system';
    var isDark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-surface-canvas text-text-primary font-sans" suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
