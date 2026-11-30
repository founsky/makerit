import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { Toaster } from 'sonner'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
})

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://makerit.fr'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'MakerIt — Objets imprimés en 3D et impression sur devis',
    template: '%s | MakerIt',
  },
  description:
    'Boutique d\'objets imprimés en 3D, fabriqués à la commande en France. Envoyez aussi votre fichier STL pour une estimation immédiate et un devis.',
  keywords: [
    'impression 3D',
    'objets imprimés en 3D',
    'impression 3D sur devis',
    'imprimer fichier STL',
    'devis impression 3D',
    'impression 3D France',
    'support casque',
    'socle manette',
  ],
  authors: [{ name: 'MakerIt' }],
  creator: 'MakerIt',
  publisher: 'MakerIt',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'fr_FR',
    url: siteUrl,
    siteName: 'MakerIt',
    title: 'MakerIt — Objets imprimés en 3D et impression sur devis',
    description:
      'Objets imprimés en 3D à la commande, et impression de vos fichiers STL sur devis.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MakerIt — Objets imprimés en 3D et impression sur devis',
    description:
      'Objets imprimés en 3D à la commande, et impression de vos fichiers STL sur devis.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#4f46e5',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fr" className={inter.variable}>
      <body>
        {children}
        <Toaster position="top-right" richColors />
      </body>
    </html>
  )
}
