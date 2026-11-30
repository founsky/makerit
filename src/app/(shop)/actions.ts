'use server'

import { headers } from 'next/headers'
import { prisma } from '@/lib/prisma'
import { currentUser } from '@/lib/shop/auth'
import { parseCart, priceCart, totals, type CartLine } from '@/lib/shop/cart'
import { shippingOptions, type ShippingOption } from '@/lib/shop/shipping'
import { getSettings } from '@/lib/shop/settings'
import { countryZone } from '@/lib/shop/countries'
import { nextNumber } from '@/lib/shop/numbering'
import { createCheckoutSession, stripeEnabled } from '@/lib/shop/stripe'
import { productImages } from '@/components/shop/product-card'

export interface CartPreview {
  lines: {
    index: number
    productId: string
    slug: string
    title: string
    image: string | null
    options: string | null
    unitPriceCents: number
    quantity: number
  }[]
  errors: string[]
  subtotalCents: number
  weightGrams: number
  shipping: ShippingOption[]
}

/** Panier recalculé côté serveur + options de livraison pour le pays donné. */
export async function previewCart(rawLines: CartLine[], country: string): Promise<CartPreview> {
  const lines = parseCart(rawLines)
  const settings = await getSettings()
  const { lines: priced, errors } = await priceCart(lines)
  const products = await prisma.product.findMany({ where: { id: { in: priced.map((l) => l.productId) } } })
  const { subtotalCents, weightGrams } = totals(priced, settings.packagingGrams)
  const shipping = priced.length ? await shippingOptions({ country, weightGrams, subtotalCents }) : []
  return {
    lines: priced.map((l) => {
      const p = products.find((x) => x.id === l.productId)!
      return {
        index: l.index,
        productId: l.productId,
        slug: p.slug,
        title: l.label,
        image: productImages(p.images)[0] ?? null,
        options: l.options,
        unitPriceCents: l.unitPriceCents,
        quantity: l.quantity,
      }
    }),
    errors,
    subtotalCents,
    weightGrams,
    shipping,
  }
}

/** Options de livraison pour un devis accepté. */
export async function previewQuoteShipping(quoteId: string, country: string) {
  const user = await currentUser()
  if (!user) return { shipping: [] as ShippingOption[] }
  const quote = await prisma.quote.findFirst({ where: { id: quoteId, userId: user.id } })
  if (!quote?.priceCents) return { shipping: [] as ShippingOption[] }
  const settings = await getSettings()
  const weightGrams = (quote.weightGrams ?? 0) + settings.packagingGrams
  return { shipping: await shippingOptions({ country, weightGrams, subtotalCents: quote.priceCents }) }
}

export interface CheckoutInput {
  source: 'cart' | 'quote'
  cart?: CartLine[]
  quoteId?: string
  shippingCode: string
  paymentMethod: 'STRIPE' | 'TRANSFER'
  shipName: string
  shipLine1: string
  shipLine2?: string
  shipPostalCode: string
  shipCity: string
  shipCountry: string
  phone?: string
  customerNote?: string
  acceptCgv: boolean
}

export async function placeOrder(input: CheckoutInput): Promise<{ ok: true; redirect: string } | { ok: false; error: string }> {
  const user = await currentUser()
  if (!user) return { ok: false, error: 'Veuillez vous connecter pour commander.' }
  if (!input.acceptCgv) return { ok: false, error: 'Merci d’accepter les conditions générales de vente.' }

  const settings = await getSettings()
  const zone = countryZone(input.shipCountry)
  if (!zone) return { ok: false, error: 'Pays de livraison non desservi.' }

  // 1. Articles
  let lines: { productId: string | null; label: string; options: string | null; unitPriceCents: number; quantity: number; weightGrams: number }[]
  let quoteId: string | null = null
  if (input.source === 'quote') {
    const quote = await prisma.quote.findFirst({ where: { id: input.quoteId, userId: user.id }, include: { order: true, items: true } })
    if (!quote || !quote.priceCents) return { ok: false, error: 'Devis introuvable.' }
    if (quote.order) return { ok: true, redirect: `/compte/commandes/${quote.order.id}` }
    if (quote.status !== 'QUOTED' && quote.status !== 'ACCEPTED') return { ok: false, error: 'Ce devis ne peut plus être commandé.' }
    if (quote.validUntil && quote.validUntil < new Date()) return { ok: false, error: 'Ce devis a expiré. Contactez-nous pour le renouveler.' }
    quoteId = quote.id
    const pieces = quote.items.reduce((s, i) => s + i.quantity, 0)
    lines = [{
      productId: null,
      label: `Impression sur devis ${quote.number}`,
      options: `${quote.items.length} fichier${quote.items.length > 1 ? 's' : ''}, ${pieces} pièce${pieces > 1 ? 's' : ''}`,
      unitPriceCents: quote.priceCents,
      quantity: 1,
      weightGrams: quote.weightGrams ?? 0,
    }]
  } else {
    const { lines: priced, errors } = await priceCart(parseCart(input.cart))
    if (errors.length) return { ok: false, error: errors.join(' ') }
    if (!priced.length) return { ok: false, error: 'Votre panier est vide.' }
    lines = priced.map(({ index: _index, ...l }) => l)
  }

  // 2. Livraison (recalculée)
  const { subtotalCents, weightGrams } = totals(lines, settings.packagingGrams)
  const options = await shippingOptions({ country: input.shipCountry, weightGrams, subtotalCents })
  const ship = options.find((o) => o.code === input.shippingCode)
  if (!ship) return { ok: false, error: 'Mode de livraison indisponible pour ce colis.' }

  const name = input.shipName?.trim()
  if (!name) return { ok: false, error: 'Indiquez le nom du destinataire.' }
  if (!ship.pickup && (!input.shipLine1?.trim() || !input.shipPostalCode?.trim() || !input.shipCity?.trim()))
    return { ok: false, error: 'Adresse de livraison incomplète.' }

  // 3. Paiement
  const method = input.paymentMethod
  if (method === 'STRIPE' && !stripeEnabled()) return { ok: false, error: 'Le paiement par carte n’est pas encore disponible.' }
  if (method === 'TRANSFER' && !settings.transferEnabled) return { ok: false, error: 'Le paiement par virement n’est pas disponible.' }

  // 4. Création
  const number = await nextNumber('CMD')
  const order = await prisma.$transaction(async (tx) => {
    for (const l of lines) {
      if (!l.productId) continue
      const p = await tx.product.findUnique({ where: { id: l.productId } })
      if (p?.stock != null) {
        if (p.stock < l.quantity) throw new Error(`Stock insuffisant pour « ${p.title} ».`)
        await tx.product.update({ where: { id: p.id }, data: { stock: { decrement: l.quantity } } })
      }
    }
    if (quoteId) await tx.quote.update({ where: { id: quoteId }, data: { status: 'ACCEPTED' } })
    await tx.user.update({
      where: { id: user.id },
      data: ship.pickup
        ? { phone: input.phone || undefined }
        : {
            addressLine1: input.shipLine1.trim(),
            addressLine2: input.shipLine2?.trim() || null,
            postalCode: input.shipPostalCode.trim(),
            city: input.shipCity.trim(),
            country: input.shipCountry,
            phone: input.phone || undefined,
          },
    })
    return tx.order.create({
      data: {
        number,
        userId: user.id,
        quoteId,
        subtotalCents,
        shippingCents: ship.priceCents,
        totalCents: subtotalCents + ship.priceCents,
        weightGrams,
        shippingCode: ship.code,
        shippingLabel: ship.label,
        shipName: name,
        shipLine1: ship.pickup ? '—' : input.shipLine1.trim(),
        shipLine2: ship.pickup ? null : input.shipLine2?.trim() || null,
        shipPostalCode: ship.pickup ? '—' : input.shipPostalCode.trim(),
        shipCity: ship.pickup ? '—' : input.shipCity.trim(),
        shipCountry: input.shipCountry,
        phone: input.phone?.trim() || null,
        customerNote: input.customerNote?.trim() || null,
        paymentMethod: method,
        items: { create: lines.map((l) => ({ ...l })) },
      },
    })
  }).catch((e: Error) => e)
  if (order instanceof Error) return { ok: false, error: order.message }

  if (method === 'STRIPE') {
    try {
      const h = await headers()
      const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host')}`
      const dbUser = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
      const session = await createCheckoutSession({
        orderId: order.id,
        orderNumber: order.number,
        email: dbUser.email,
        lines: lines.map((l) => ({ label: l.options ? `${l.label} (${l.options})` : l.label, unitCents: l.unitPriceCents, quantity: l.quantity })),
        shippingLabel: ship.label,
        shippingCents: ship.priceCents,
        baseUrl,
      })
      await prisma.order.update({ where: { id: order.id }, data: { stripeSessionId: session.id } })
      return { ok: true, redirect: session.url }
    } catch (e) {
      console.error('Stripe', e)
      return { ok: true, redirect: `/compte/commandes/${order.id}?paiement=erreur` }
    }
  }
  return { ok: true, redirect: `/compte/commandes/${order.id}?nouvelle=1` }
}
