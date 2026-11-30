'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function AdminNav({ counts }: { counts: { quotes: number; orders: number } }) {
  const pathname = usePathname()
  const items = [
    { href: '/admin', label: 'Tableau de bord', exact: true },
    { href: '/admin/devis', label: 'Devis', badge: counts.quotes },
    { href: '/admin/commandes', label: 'Commandes', badge: counts.orders },
    { href: '/admin/produits', label: 'Produits' },
    { href: '/admin/livraison', label: 'Livraison' },
    { href: '/admin/reglages', label: 'Réglages' },
  ]
  return (
    <nav className="flex md:flex-col gap-1 px-3 pb-3 overflow-x-auto">
      {items.map((i) => {
        const active = i.exact ? pathname === i.href : pathname.startsWith(i.href)
        return (
          <Link
            key={i.href}
            href={i.href}
            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            {i.label}
            {!!i.badge && <span className="min-w-5 h-5 px-1.5 rounded-full bg-indigo-600 text-white text-[11px] flex items-center justify-center">{i.badge}</span>}
          </Link>
        )
      })}
    </nav>
  )
}
