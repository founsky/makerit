import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/shop/auth'
import { getSettings } from '@/lib/shop/settings'
import { syncStripePayment } from '@/lib/shop/orders'
import { formatCents } from '@/lib/shop/money'
import { formatDate } from '@/lib/utils'
import { ORDER_STATUS, StatusBadge } from '@/lib/shop/status'
import { OrderSummary } from '@/components/shop/order-summary'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Commande', robots: { index: false } }

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ paiement?: string; nouvelle?: string }> }

const STEPS = ['PENDING_PAYMENT', 'PAID', 'PRINTING', 'SHIPPED', 'DELIVERED']

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params
  const { paiement, nouvelle } = await searchParams
  const user = await requireUser(`/compte/commandes/${id}`)
  let order = await prisma.order.findFirst({ where: { id, userId: user.id }, include: { items: true } })
  if (!order) notFound()

  if (paiement === 'ok' && (await syncStripePayment(order))) {
    order = (await prisma.order.findUnique({ where: { id }, include: { items: true } }))!
  }
  const settings = await getSettings()
  const step = STEPS.indexOf(order.status)

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <Link href="/compte" className="text-sm text-slate-500 hover:text-indigo-600">← Mon compte</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-slate-900">Commande {order.number}</h1>
        <StatusBadge map={ORDER_STATUS} status={order.status} />
      </div>
      <p className="text-sm text-slate-500 -mt-4">Passée le {formatDate(order.createdAt)}</p>

      {nouvelle && <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-sm">Merci, votre commande est enregistrée !</div>}
      {paiement === 'annule' && order.status === 'PENDING_PAYMENT' && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 text-sm">Le paiement a été annulé. La commande reste en attente.</div>
      )}
      {paiement === 'erreur' && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm">Le paiement par carte n’a pas pu démarrer. Contactez-nous ou réessayez plus tard.</div>
      )}

      {order.status === 'PENDING_PAYMENT' && order.paymentMethod === 'TRANSFER' && (
        <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/50 p-5">
          <h2 className="font-semibold text-slate-900">Paiement par virement</h2>
          <p className="text-sm text-slate-600 mt-1">
            Virez <strong>{formatCents(order.totalCents)}</strong> en indiquant la référence <strong className="font-mono">{order.number}</strong>.
            L’impression démarre dès réception.
          </p>
          <pre className="mt-3 text-sm bg-white rounded-xl border border-slate-200 p-4 whitespace-pre-wrap font-mono">{settings.bankDetails}</pre>
        </div>
      )}

      {order.status !== 'CANCELLED' && (
        <ol className="grid grid-cols-5 gap-1 text-[11px] sm:text-xs">
          {STEPS.map((s, i) => (
            <li key={s} className="text-center">
              <div className={`h-1.5 rounded-full mb-1.5 ${i <= step ? 'bg-indigo-600' : 'bg-slate-200'}`} />
              <span className={i <= step ? 'text-slate-900 font-medium' : 'text-slate-400'}>{ORDER_STATUS[s].label}</span>
            </li>
          ))}
        </ol>
      )}

      <OrderSummary order={order} />
      <p className="text-xs text-slate-400">{settings.vatNote}</p>
    </div>
  )
}
