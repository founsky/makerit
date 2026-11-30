import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/shop/auth'
import { getSettings } from '@/lib/shop/settings'
import { stripeEnabled } from '@/lib/shop/stripe'
import { CheckoutForm } from './checkout-form'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Commande', robots: { index: false } }

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ devis?: string }> }) {
  const { devis } = await searchParams
  const sessionUser = await requireUser(devis ? `/commande?devis=${devis}` : '/commande')
  const [user, settings] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: sessionUser.id } }),
    getSettings(),
  ])

  let quote: { id: string; number: string; priceCents: number; summary: string } | null = null
  if (devis) {
    const q = await prisma.quote.findFirst({ where: { id: devis, userId: user.id }, include: { items: true, order: true } })
    if (!q || !q.priceCents) redirect('/compte')
    if (q.order) redirect(`/compte/commandes/${q.order.id}`)
    const pieces = q.items.reduce((s, i) => s + i.quantity, 0)
    quote = { id: q.id, number: q.number, priceCents: q.priceCents, summary: `${q.items.length} fichier(s), ${pieces} pièce(s)` }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-3xl font-bold text-slate-900 mb-8">Finaliser la commande</h1>
      <CheckoutForm
        quote={quote}
        stripe={stripeEnabled()}
        transfer={settings.transferEnabled}
        defaults={{
          shipName: user.name,
          shipLine1: user.addressLine1 ?? '',
          shipLine2: user.addressLine2 ?? '',
          shipPostalCode: user.postalCode ?? '',
          shipCity: user.city ?? '',
          shipCountry: user.country && user.country.length === 2 ? user.country : 'FR',
          phone: user.phone ?? '',
        }}
      />
    </div>
  )
}
