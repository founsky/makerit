import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { formatCents } from '@/lib/shop/money'
import { formatDate } from '@/lib/utils'
import { ORDER_STATUS, StatusBadge } from '@/lib/shop/status'
import { stripeEnabled } from '@/lib/shop/stripe'
import { getSettings } from '@/lib/shop/settings'
import { card } from './ui'

export default async function AdminHome() {
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  const [pendingQuotes, toShip, waitingPayment, monthPaid, recentOrders, settings] = await Promise.all([
    prisma.quote.findMany({ where: { status: 'PENDING' }, include: { user: true, items: true }, orderBy: { createdAt: 'asc' } }),
    prisma.order.findMany({ where: { status: { in: ['PAID', 'PRINTING'] } }, include: { user: true }, orderBy: { paidAt: 'asc' } }),
    prisma.order.count({ where: { status: 'PENDING_PAYMENT' } }),
    prisma.order.aggregate({ where: { paidAt: { gte: monthStart }, status: { not: 'CANCELLED' } }, _sum: { totalCents: true, shippingCents: true }, _count: true }),
    prisma.order.findMany({ take: 5, orderBy: { createdAt: 'desc' }, include: { user: true } }),
    getSettings(),
  ])
  const setupMissing = !settings.legalName || !settings.siret || settings.bankDetails.includes('…')

  return (
    <div className="space-y-8 max-w-5xl">
      <h1 className="text-2xl font-bold text-slate-900">Tableau de bord</h1>

      {(setupMissing || !stripeEnabled()) && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 text-sm space-y-1">
          {setupMissing && <p>Complétez vos informations légales et bancaires dans <Link href="/admin/reglages" className="underline font-medium">Réglages</Link> avant d’ouvrir la boutique.</p>}
          {!stripeEnabled() && <p>Paiement par carte désactivé : ajoutez <code>STRIPE_SECRET_KEY</code> et <code>STRIPE_WEBHOOK_SECRET</code> dans <code>.env</code> (seul le virement est proposé).</p>}
        </div>
      )}

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {[
          ['Devis à chiffrer', pendingQuotes.length, '/admin/devis'],
          ['À imprimer / expédier', toShip.length, '/admin/commandes'],
          ['En attente de paiement', waitingPayment, '/admin/commandes?statut=PENDING_PAYMENT'],
          ['Encaissé ce mois', formatCents(monthPaid._sum.totalCents ?? 0), '/admin/commandes'],
        ].map(([label, value, href]) => (
          <Link key={label as string} href={href as string} className={`${card} hover:border-indigo-300`}>
            <div className="text-xs text-slate-500">{label}</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{value}</div>
          </Link>
        ))}
      </div>

      <section className={card}>
        <h2 className="font-semibold text-slate-900 mb-3">Devis à chiffrer</h2>
        {pendingQuotes.length === 0 ? <p className="text-sm text-slate-500">Rien en attente.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {pendingQuotes.map((q) => (
              <li key={q.id}>
                <Link href={`/admin/devis/${q.id}`} className="flex gap-4 py-2 hover:text-indigo-700">
                  <span className="font-medium">{q.number}</span>
                  <span className="text-slate-500">{q.user.name}</span>
                  <span className="text-slate-400">{q.items.length} fichier(s)</span>
                  <span className="ml-auto text-slate-500">{q.estimateCents != null ? `≈ ${formatCents(q.estimateCents)}` : 'à estimer'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <h2 className="font-semibold text-slate-900 mb-3">À imprimer / expédier</h2>
        {toShip.length === 0 ? <p className="text-sm text-slate-500">Rien à expédier.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {toShip.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/commandes/${o.id}`} className="flex gap-4 py-2 hover:text-indigo-700">
                  <span className="font-medium">{o.number}</span>
                  <span className="text-slate-500">{o.user.name}</span>
                  <span className="text-slate-400">{o.shippingLabel}</span>
                  <span className="ml-auto"><StatusBadge map={ORDER_STATUS} status={o.status} /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <h2 className="font-semibold text-slate-900 mb-3">Dernières commandes</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {recentOrders.map((o) => (
            <li key={o.id}>
              <Link href={`/admin/commandes/${o.id}`} className="flex gap-4 py-2 hover:text-indigo-700">
                <span className="font-medium">{o.number}</span>
                <span className="text-slate-500">{formatDate(o.createdAt)}</span>
                <span className="text-slate-500">{o.user.name}</span>
                <span className="ml-auto"><StatusBadge map={ORDER_STATUS} status={o.status} /></span>
                <span className="w-20 text-right font-medium">{formatCents(o.totalCents)}</span>
              </Link>
            </li>
          ))}
          {recentOrders.length === 0 && <li className="text-slate-500 py-2">Aucune commande.</li>}
        </ul>
      </section>
    </div>
  )
}
