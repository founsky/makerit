import { prisma } from '@/lib/prisma'
import { getCheckoutSession, stripeEnabled } from './stripe'

export async function markPaid(orderId: string) {
  await prisma.order.updateMany({
    where: { id: orderId, status: 'PENDING_PAYMENT' },
    data: { status: 'PAID', paidAt: new Date() },
  })
}

/** Au retour de Stripe : vérifie la session (au cas où le webhook n'est pas encore arrivé). */
export async function syncStripePayment(order: { id: string; status: string; stripeSessionId: string | null }) {
  if (order.status !== 'PENDING_PAYMENT' || !order.stripeSessionId || !stripeEnabled()) return false
  try {
    const s = await getCheckoutSession(order.stripeSessionId)
    if (s.payment_status === 'paid') {
      await markPaid(order.id)
      return true
    }
  } catch (e) {
    console.error('Stripe sync', e)
  }
  return false
}

/** Annulation : remet en stock les articles du catalogue gérés en stock. */
export async function cancelOrder(orderId: string) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } })
    if (!order || order.status === 'CANCELLED') return
    for (const item of order.items) {
      if (!item.productId) continue
      const p = await tx.product.findUnique({ where: { id: item.productId } })
      if (p?.stock != null) await tx.product.update({ where: { id: p.id }, data: { stock: { increment: item.quantity } } })
    }
    await tx.order.update({ where: { id: orderId }, data: { status: 'CANCELLED' } })
    if (order.quoteId) await tx.quote.update({ where: { id: order.quoteId }, data: { status: 'QUOTED' } })
  })
}
