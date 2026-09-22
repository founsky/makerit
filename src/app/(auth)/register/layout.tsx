import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Inscription',
  description: 'Créez votre compte MakerIt gratuitement, en tant que client ou en tant que maker, et rejoignez la communauté.',
  alternates: { canonical: '/register' },
  robots: { index: true, follow: true },
}

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children
}
