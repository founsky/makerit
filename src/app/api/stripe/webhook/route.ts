import { NextRequest, NextResponse } from 'next/server'
import { verifyWebhook } from '@/lib/shop/stripe'
import { markPaid } from '@/lib/shop/orders'
import { prisma } from '@/lib/prisma'

/** Webhook Stripe : événement checkout.session.completed → commande payée. */
export async function POST(request: NextRequest) {
  const payload = await request.text()
  if (!verifyWebhook(payload, request.headers.get('stripe-signature'))) {
    return NextResponse.json({ error: 'Signature invalide' }, { status: 400 })
  }
  const event = JSON.parse(payload)
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const session = event.data.object
    if (session.payment_status === 'paid') {
      const order = await prisma.order.findUnique({ where: { stripeSessionId: session.id } })
      if (order) await markPaid(order.id)
    }
  }
  return NextResponse.json({ received: true })
}
