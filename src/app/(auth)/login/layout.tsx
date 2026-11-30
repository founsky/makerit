import type { Metadata } from 'next'
import { Suspense } from 'react'

export const metadata: Metadata = {
  title: 'Connexion',
  description: 'Connectez-vous pour suivre vos commandes et vos devis d’impression 3D.',
  alternates: { canonical: '/login' },
  robots: { index: true, follow: true },
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <Suspense>{children}</Suspense>
}
