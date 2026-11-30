import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { formatCents, formatGrams } from '@/lib/shop/money'
import { getSettings } from '@/lib/shop/settings'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Livraison et délais', alternates: { canonical: '/livraison' } }

export default async function ShippingInfoPage() {
  const [methods, settings] = await Promise.all([
    prisma.shippingMethod.findMany({ where: { active: true }, include: { rates: { orderBy: { maxWeightGrams: 'asc' } } }, orderBy: { sortOrder: 'asc' } }),
    getSettings(),
  ])

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Livraison et délais</h1>
        <p className="text-slate-600 mt-3">
          Chaque pièce est imprimée à la commande. Le délai de fabrication est indiqué sur chaque produit (ou dans votre devis) et s’ajoute au délai
          du transporteur. Les frais de port dépendent du poids du colis, emballage compris (environ {formatGrams(settings.packagingGrams)}), et du mode choisi.
        </p>
      </div>
      {methods.map((m) => (
        <section key={m.id} className="rounded-2xl border border-slate-200 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold text-slate-900">{m.label}</h2>
            <span className="text-xs text-slate-500">{m.zone === 'FR' ? 'France métropolitaine' : 'Europe'}</span>
          </div>
          {m.description && <p className="text-sm text-slate-600 mt-1">{m.description}</p>}
          {m.freeAboveCents != null && <p className="text-sm text-emerald-700 mt-1">Offert dès {formatCents(m.freeAboveCents)} d’achat.</p>}
          {!m.pickup && m.rates.length > 0 && (
            <table className="mt-3 text-sm w-full max-w-sm">
              <tbody className="divide-y divide-slate-100">
                {m.rates.map((r, i) => (
                  <tr key={r.id}>
                    <td className="py-1 text-slate-600">
                      {i === 0 ? 'Jusqu’à' : `${formatGrams(m.rates[i - 1].maxWeightGrams)} à`} {formatGrams(r.maxWeightGrams)}
                    </td>
                    <td className="py-1 text-right font-medium">{formatCents(r.priceCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ))}
    </div>
  )
}
