import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { formatDate } from '@/lib/utils'
import { formatCents } from '@/lib/shop/money'
import { ORDER_STATUS, StatusBadge } from '@/lib/shop/status'
import { OrderSummary } from '@/components/shop/order-summary'
import { updateOrder } from '../../actions'
import { Field, btnPrimary, btnSecondary, card, inputCls } from '../../ui'

export default async function AdminOrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const order = await prisma.order.findUnique({ where: { id }, include: { items: true, user: true, quote: true } })
  if (!order) notFound()
  const open = order.status !== 'CANCELLED'

  return (
    <div className="max-w-5xl space-y-6">
      <Link href="/admin/commandes" className="text-sm text-slate-500 hover:text-indigo-600">← Commandes</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Commande {order.number}</h1>
        <StatusBadge map={ORDER_STATUS} status={order.status} />
      </div>
      <div className="text-sm text-slate-500 -mt-4 space-x-3">
        <span>Passée le {formatDate(order.createdAt)}</span>
        <span>Client : {order.user.name} — {order.user.email}</span>
        {order.quote && <Link href={`/admin/devis/${order.quote.id}`} className="text-indigo-600 hover:underline">Devis {order.quote.number}</Link>}
      </div>

      {order.status === 'PENDING_PAYMENT' && (
        <div className={`${card} flex flex-wrap items-center gap-4 border-amber-200 bg-amber-50`}>
          <p className="text-sm text-amber-900 flex-1">
            En attente de paiement ({order.paymentMethod === 'STRIPE' ? 'carte, via Stripe' : `virement de ${formatCents(order.totalCents)}, réf. ${order.number}`}).
          </p>
          <form action={updateOrder}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="op" value="paid" />
            <button className={btnPrimary}>Marquer comme payée</button>
          </form>
        </div>
      )}
      {order.paidAt && <p className="text-sm text-emerald-700">Payée le {formatDate(order.paidAt)}</p>}

      <OrderSummary order={order} />

      {open && order.status !== 'PENDING_PAYMENT' && (
        <form action={updateOrder} className={`${card} space-y-4`}>
          <h2 className="font-semibold text-slate-900">Suivi</h2>
          <input type="hidden" name="id" value={order.id} />
          <input type="hidden" name="op" value="status" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Statut">
              <select name="status" defaultValue={order.status} className={inputCls}>
                {['PAID', 'PRINTING', 'SHIPPED', 'DELIVERED'].map((s) => <option key={s} value={s}>{ORDER_STATUS[s].label}</option>)}
              </select>
            </Field>
            <Field label="Numéro de suivi">
              <input name="trackingNumber" defaultValue={order.trackingNumber ?? ''} className={inputCls} />
            </Field>
          </div>
          <Field label="Note interne">
            <textarea name="adminNote" rows={2} defaultValue={order.adminNote ?? ''} className={inputCls} />
          </Field>
          <button className={btnPrimary}>Enregistrer</button>
        </form>
      )}

      {open && order.status !== 'DELIVERED' && (
        <form action={updateOrder}>
          <input type="hidden" name="id" value={order.id} />
          <input type="hidden" name="op" value="cancel" />
          <button className={btnSecondary}>Annuler la commande (remet le stock)</button>
          {order.paymentMethod === 'STRIPE' && order.paidAt && <span className="ml-3 text-xs text-slate-500">Le remboursement se fait depuis le tableau de bord Stripe.</span>}
        </form>
      )}
    </div>
  )
}
