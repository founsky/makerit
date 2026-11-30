import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/shop/auth'
import { formatCents } from '@/lib/shop/money'
import { formatDate } from '@/lib/utils'
import { ORDER_STATUS, QUOTE_STATUS, StatusBadge } from '@/lib/shop/status'
import { LogoutButton } from './logout-button'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Mon compte', robots: { index: false } }

export default async function AccountPage() {
  const user = await requireUser('/compte')
  const [orders, quotes] = await Promise.all([
    prisma.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
    prisma.quote.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' }, include: { items: true } }),
  ])

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Mon compte</h1>
          <p className="text-slate-500">Bonjour {user.name}</p>
        </div>
        <LogoutButton />
      </div>

      <section>
        <h2 className="text-lg font-semibold text-slate-900 mb-3">Mes commandes</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-slate-500">Aucune commande pour l’instant. <Link href="/boutique" className="text-indigo-600 hover:underline">Découvrir la boutique</Link></p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/compte/commandes/${o.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50">
                  <span className="font-medium text-slate-900">{o.number}</span>
                  <span className="text-sm text-slate-500 hidden sm:inline">{formatDate(o.createdAt)}</span>
                  <span className="ml-auto"><StatusBadge map={ORDER_STATUS} status={o.status} /></span>
                  <span className="font-semibold w-24 text-right">{formatCents(o.totalCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-slate-900">Mes devis</h2>
          <Link href="/devis" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">+ Nouveau devis</Link>
        </div>
        {quotes.length === 0 ? (
          <p className="text-sm text-slate-500">Aucune demande de devis.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
            {quotes.map((q) => (
              <li key={q.id}>
                <Link href={`/compte/devis/${q.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50">
                  <span className="font-medium text-slate-900">{q.number}</span>
                  <span className="text-sm text-slate-500 hidden sm:inline">{q.items.length} fichier{q.items.length > 1 ? 's' : ''}</span>
                  <span className="ml-auto"><StatusBadge map={QUOTE_STATUS} status={q.status} /></span>
                  <span className="font-semibold w-24 text-right">{q.priceCents != null ? formatCents(q.priceCents) : '—'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
