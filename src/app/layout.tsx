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
    default: 'MakerIt - La marketplace des makers d\'impression 3D en France',
    template: '%s | MakerIt',
  },
  description:
    'MakerIt connecte les makers d\'impression 3D et leurs clients partout en France. Trouvez un maker près de chez vous, commandez une impression 3D personnalisée ou vendez vos modèles STL en toute sécurité.',
  keywords: [
    'impression 3D',
    'maker',
    'makers 3D',
    'marketplace impression 3D',
    'imprimante 3D',
    'modèle STL',
    'fichier STL',
    'impression 3D France',
    'commande impression 3D',
    'vendre modèles 3D',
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
    title: 'MakerIt - La marketplace des makers d\'impression 3D en France',
    description:
      'Connectez-vous avec des makers 3D locaux pour imprimer vos créations ou partagez vos modèles avec la communauté.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MakerIt - La marketplace des makers d\'impression 3D en France',
    description:
      'Connectez-vous avec des makers 3D locaux pour imprimer vos créations ou partagez vos modèles avec la communauté.',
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
