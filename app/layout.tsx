import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import './globals.css';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { LanguageProvider } from '@/context/LanguageContext';
import { ArchiveProvider } from '@/context/ArchiveContext';
import { AdminPathProvider } from '@/context/AdminPathContext';
import { NavigationTransitionProvider } from '@/context/NavigationTransitionContext';
import { AppShell } from '@/components/layout/AppShell';
import { SplashScreen } from '@/components/ui/SplashScreen';

// Primary typography variables for bi-directional Kurdish, Arabic & Latin editorial styles
const vazirmatn = { variable: 'var(--font-vazirmatn)' };
const cormorant = { variable: 'var(--font-cormorant)' };
const cinzel = { variable: 'var(--font-cinzel)' };
const inter = { variable: 'var(--font-inter)' };

// Enforce real-time dynamic rendering & disable static HTML caching across all devices
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

// PWA Viewport Configuration: 100dvh optimization & notch safe-area
export const viewport: Viewport = {
  themeColor: '#06b6d4',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

const SITE_URL = 'https://archive.chamchamal-arts.workers.dev';
const SITE_TITLE = 'ئەرشیفی پەیمانگەی هونەرە جوانەکانی چەمچەماڵ';
const SITE_DESCRIPTION =
  'ئەرشیفی دیجیتاڵی و گەلەری سێ ڕەهەندی (3D) بۆ بەرهەمە هونەرییەکانی خوێندکاران و مامۆستایانی پەیمانگەی هونەرە جوانەکانی چەمچەماڵ.';

// Museum Curatorial Metadata & PWA Inscription
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_TITLE}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'ئەرشیفی پەیمانگەی هونەرە جوانەکانی چەمچەماڵ',
    'پەیمانگەی هونەرە جوانەکانی چەمچەماڵ',
    'پەیمانگەی هونەرە جوانەكان چەمچەماڵ',
    'هونەرەجوانەكانی چەمچەماڵ',
    'هونەرەجوانەکانی چەمچەماڵ',
    'هونەر چەمچەماڵ',
    'ئەرشیفی هونەری چەمچەماڵ',
    'Chamchamal Institute of Fine Arts Archive',
    'Chamchamal Fine Arts',
    'معهد الفنون الجميلة جمجمال',
  ],
  applicationName: 'ئەرشیفی هونەرە جوانەکان',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ئەرشیفی هونەرە جوانەکان',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
  formatDetection: {
    telephone: false,
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '',
  },
  openGraph: {
    type: 'website',
    locale: 'ckb_IQ',
    alternateLocale: ['ar_IQ', 'en_US'],
    url: SITE_URL,
    siteName: SITE_TITLE,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: '/icons/icon-512x512.png',
        width: 512,
        height: 512,
        alt: SITE_TITLE,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/icons/icon-512x512.png'],
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'EducationalOrganization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_TITLE,
      alternateName: [
        'هونەرەجوانەكانی چەمچەماڵ',
        'پەیمانگەی هونەرە جوانەكان چەمچەماڵ',
        'هونەر چەمچەماڵ',
        'Chamchamal Institute of Fine Arts',
      ],
      url: SITE_URL,
      logo: `${SITE_URL}/icons/icon-512x512.png`,
      description: SITE_DESCRIPTION,
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Chamchamal',
        addressRegion: 'Sulaymaniyah',
        addressCountry: 'IQ',
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_TITLE,
      alternateName: [
        'هونەرەجوانەكانی چەمچەماڵ',
        'پەیمانگەی هونەرە جوانەكان چەمچەماڵ',
        'هونەر چەمچەماڵ',
        'Chamchamal Institute of Fine Arts',
      ],
      description: SITE_DESCRIPTION,
      inLanguage: ['ckb', 'ar', 'en'],
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const activeAdminBasePath = headers().get('x-admin-portal-path') || undefined;

  return (
    <html
      lang="ckb"
      dir="rtl"
      className={`${vazirmatn.variable} ${cormorant.variable} ${cinzel.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-transparent text-parchment font-kurdish antialiased min-h-screen selection:bg-indigo-500/20 selection:text-indigo-900 dark:selection:bg-indigo-400/30 dark:selection:text-indigo-100">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <LanguageProvider>
            <ArchiveProvider>
              <AdminPathProvider initialBasePath={activeAdminBasePath}>
                <NavigationTransitionProvider>
                  <SplashScreen />
                  <AppShell>
                    {children}
                  </AppShell>
                </NavigationTransitionProvider>
              </AdminPathProvider>
            </ArchiveProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
