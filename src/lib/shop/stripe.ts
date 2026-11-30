import { createHmac, timingSafeEqual } from 'crypto'

/**
 * Intégration Stripe Checkout minimale via l'API REST (pas de dépendance).
 * Activée seulement si STRIPE_SECRET_KEY est renseignée.
 */
export function stripeEnabled() {
  return Boolean(process.env.STRIPE_SECRET_KEY)
}

function encode(obj: Record<string, unknown>, prefix = ''): string[] {
  const out: string[] = []
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue
    const key = prefix ? `${prefix}[${k}]` : k
    if (typeof v === 'object') out.push(...encode(v as Record<string, unknown>, key))
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`)
  }
  return out
}

async function stripe<T>(method: 'GET' | 'POST', path: string, body?: Record<string, unknown>): Promise<T> {
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body ? encode(body).join('&') : undefined,
    cache: 'no-store',
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error?.message ?? `Stripe ${res.status}`)
  return data as T
}

export interface CheckoutLine {
  label: string
  unitCents: number
  quantity: number
}

export async function createCheckoutSession(params: {
  orderId: string
  orderNumber: string
  email: string
  lines: CheckoutLine[]
  shippingLabel: string
  shippingCents: number
  baseUrl: string
}): Promise<{ id: string; url: string }> {
  const lineItems: Record<string, unknown> = {}
  const all = [...params.lines]
  if (params.shippingCents > 0) all.push({ label: `Livraison — ${params.shippingLabel}`, unitCents: params.shippingCents, quantity: 1 })
  all.forEach((l, i) => {
    lineItems[i] = {
      quantity: l.quantity,
      price_data: { currency: 'eur', unit_amount: l.unitCents, product_data: { name: l.label.slice(0, 250) } },
    }
  })
  return stripe('POST', '/checkout/sessions', {
    mode: 'payment',
    customer_email: params.email,
    client_reference_id: params.orderId,
    metadata: { orderId: params.orderId, orderNumber: params.orderNumber },
    line_items: lineItems,
    success_url: `${params.baseUrl}/compte/commandes/${params.orderId}?paiement=ok`,
    cancel_url: `${params.baseUrl}/compte/commandes/${params.orderId}?paiement=annule`,
  })
}

export async function getCheckoutSession(id: string) {
  return stripe<{ id: string; payment_status: string; metadata: { orderId?: string } }>('GET', `/checkout/sessions/${id}`)
}

/** Vérifie l'en-tête Stripe-Signature (schéma v1, tolérance 5 min). */
export function verifyWebhook(payload: string, header: string | null): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret || !header) return false
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]))
  const t = parts.t
  const sig = header.split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3))
  if (!t || sig.length === 0) return false
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false
  const expected = createHmac('sha256', secret).update(`${t}.${payload}`).digest()
  return sig.some((s) => {
    const b = Buffer.from(s, 'hex')
    return b.length === expected.length && timingSafeEqual(b, expected)
  })
}
