import Link from 'next/link'
import { CartProvider, CartBadge } from '@/components/shop/cart-provider'
import { currentUser } from '@/lib/shop/auth'
import { getSettings } from '@/lib/shop/settings'

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [user, settings] = await Promise.all([currentUser(), getSettings()])

  return (
    <CartProvider>
      <div className="min-h-screen flex flex-col bg-white">
        <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-100">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-3 sm:gap-6">
            <Link href="/" className="flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-lg flex items-center justify-center shadow-sm">
                <span className="text-white font-bold text-sm">{settings.shopName.charAt(0)}</span>
              </div>
              <span className="hidden min-[400px]:inline text-lg font-bold text-slate-900">{settings.shopName}</span>
            </Link>
            <nav className="flex items-center sm:gap-4 text-sm font-medium">
              <Link href="/boutique" className="px-2 py-1 text-slate-600 hover:text-indigo-600">Boutique</Link>
              <Link href="/devis" className="px-2 py-1 text-slate-600 hover:text-indigo-600 whitespace-nowrap">
                <span className="hidden sm:inline">Impression 3D &amp; CNC sur </span>devis
              </Link>
            </nav>
            <div className="ml-auto flex items-center gap-1 sm:gap-4">
              {user?.role === 'ADMIN' && (
                <Link href="/admin" className="hidden sm:inline-block text-sm font-medium text-violet-700 bg-violet-50 px-3 py-1.5 rounded-lg hover:bg-violet-100">
                  Admin
                </Link>
              )}
              <Link
                href={user ? '/compte' : '/login?next=/compte'}
                className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                aria-label={user ? 'Mon compte' : 'Connexion'}
                title={user ? `Mon compte (${user.name})` : 'Connexion'}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </Link>
              <Link href="/panier" className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100" aria-label="Panier">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 11H4L5 9z" />
                </svg>
                <CartBadge />
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="border-t border-slate-100 bg-slate-50 mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid gap-8 sm:grid-cols-3 text-sm">
            <div>
              <div className="font-semibold text-slate-900 mb-2">{settings.shopName}</div>
              <p className="text-slate-500">{settings.tagline}</p>
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-900 mb-2">Boutique</div>
              <Link href="/boutique" className="block text-slate-500 hover:text-indigo-600">Catalogue</Link>
              <Link href="/devis/impression-3d" className="block text-slate-500 hover:text-indigo-600">Impression 3D de votre fichier</Link>
              <Link href="/devis/cnc" className="block text-slate-500 hover:text-indigo-600">Usinage CNC</Link>
              <Link href="/livraison" className="block text-slate-500 hover:text-indigo-600">Livraison et délais</Link>
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-900 mb-2">Informations</div>
              <Link href="/cgv" className="block text-slate-500 hover:text-indigo-600">Conditions générales de vente</Link>
              <Link href="/confidentialite" className="block text-slate-500 hover:text-indigo-600">Confidentialité</Link>
              <Link href="/faq" className="block text-slate-500 hover:text-indigo-600">FAQ</Link>
            </div>
          </div>
        </footer>
      </div>
    </CartProvider>
  )
}
