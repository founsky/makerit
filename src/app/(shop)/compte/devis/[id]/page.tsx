import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/shop/auth'
import { formatCents, formatGrams } from '@/lib/shop/money'
import { formatDate } from '@/lib/utils'
import { QUOTE_STATUS, ORDER_STATUS, StatusBadge } from '@/lib/shop/status'
import { QUALITIES, type Quality } from '@/lib/shop/pricing'
import { SERVICE_LABELS } from '@/lib/shop/settings'
import { DeclineButton } from './decline-button'
import { ModelPreview } from '@/components/model-preview'
import { modelFormatOf } from '@/lib/model-format'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Devis', robots: { index: false } }

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ nouveau?: string }> }

export default async function QuoteDetailPage({ params, searchParams }: Props) {
  const { id } = await params
  const { nouveau } = await searchParams
  const user = await requireUser(`/compte/devis/${id}`)
  const quote = await prisma.quote.findFirst({ where: { id, userId: user.id }, include: { items: true, order: true } })
  if (!quote) notFound()

  const expired = quote.validUntil != null && quote.validUntil < new Date()
  const canOrder = quote.status === 'QUOTED' && !expired && !quote.order

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <Link href="/compte" className="text-sm text-slate-500 hover:text-indigo-600">← Mon compte</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-slate-900">Devis {quote.number}</h1>
        <StatusBadge map={QUOTE_STATUS} status={quote.status} />
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${quote.service === 'CNC' ? 'bg-amber-50 text-amber-800' : 'bg-indigo-50 text-indigo-700'}`}>
          {SERVICE_LABELS[quote.service] ?? quote.service}{quote.machine ? ` · ${quote.machine}` : ''}
        </span>
      </div>
      <p className="text-sm text-slate-500 -mt-4">Demandé le {formatDate(quote.createdAt)}</p>

      {nouveau && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-sm">
          Demande reçue ! Je vérifie vos fichiers et vous envoie un prix ferme, en général sous 48 h. Il apparaîtra sur cette page.
        </div>
      )}

      {quote.status === 'QUOTED' && quote.priceCents != null && (
        <div className="rounded-2xl border-2 border-indigo-200 bg-indigo-50/50 p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-semibold text-slate-900">Proposition</h2>
            <span className="text-3xl font-bold text-slate-900">{formatCents(quote.priceCents)}</span>
          </div>
          <ul className="text-sm text-slate-600 space-y-0.5">
            {quote.leadTimeDays != null && <li>Délai de fabrication : {quote.leadTimeDays} jour{quote.leadTimeDays > 1 ? 's' : ''} ouvré{quote.leadTimeDays > 1 ? 's' : ''}</li>}
            {quote.weightGrams != null && <li>Poids d’expédition : {formatGrams(quote.weightGrams)} (frais de port calculés à la commande)</li>}
            {quote.validUntil && <li>Valable jusqu’au {formatDate(quote.validUntil)}{expired && ' — expiré'}</li>}
          </ul>
          {quote.adminNote && <p className="text-sm text-slate-700 whitespace-pre-line bg-white rounded-xl border border-slate-200 p-3">{quote.adminNote}</p>}
          {canOrder && (
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href={`/commande?devis=${quote.id}`} className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-indigo-700">
                Accepter et commander
              </Link>
              <DeclineButton quoteId={quote.id} label="Refuser le devis" />
            </div>
          )}
        </div>
      )}

      {quote.status === 'PENDING' && <DeclineButton quoteId={quote.id} label="Annuler ma demande" />}

      {quote.order && (
        <p className="text-sm">
          Commande associée :{' '}
          <Link href={`/compte/commandes/${quote.order.id}`} className="text-indigo-600 font-medium hover:underline">{quote.order.number}</Link>{' '}
          <StatusBadge map={ORDER_STATUS} status={quote.order.status} />
        </p>
      )}

      {quote.items.some((i) => modelFormatOf(i.filePath)) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {quote.items.map((i) => {
            const format = modelFormatOf(i.filePath)
            if (!format) return null
            return (
              <figure key={i.id} className="rounded-2xl border border-slate-200 bg-white p-2">
                <ModelPreview url={`/api/files/${i.filePath}`} format={format} color={i.color} heightClass="h-64" />
                <figcaption className="px-1 pt-1.5 text-xs text-slate-500 break-all">
                  {i.fileName}
                  {i.quantity > 1 && <span className="text-slate-400"> · × {i.quantity}</span>}
                </figcaption>
              </figure>
            )
          })}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="px-4 py-2 font-medium">Fichier</th>
              <th className="px-4 py-2 font-medium">Réglages</th>
              <th className="px-4 py-2 font-medium text-right">Qté</th>
              {quote.status === 'PENDING' && <th className="px-4 py-2 font-medium text-right hidden sm:table-cell">Estimation</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {quote.items.map((i) => (
              <tr key={i.id}>
                <td className="px-4 py-2">
                  <a href={`/api/files/${i.filePath}?download`} className="text-indigo-600 hover:underline break-all">{i.fileName}</a>
                  {i.sizeX != null && <div className="text-xs text-slate-400">{i.sizeX.toFixed(0)} × {i.sizeY!.toFixed(0)} × {i.sizeZ!.toFixed(0)} mm</div>}
                </td>
                <td className="px-4 py-2 text-slate-600">
                  {i.material}{i.color && ` · ${i.color}`}
                  {quote.service !== 'CNC' && (
                    <div className="text-xs text-slate-400">{QUALITIES[i.quality as Quality]?.label ?? i.quality} · {i.infill} %</div>
                  )}
                </td>
                <td className="px-4 py-2 text-right">{i.quantity}</td>
                {quote.status === 'PENDING' && <td className="px-4 py-2 text-right hidden sm:table-cell text-slate-500">{i.estimateCents != null ? `≈ ${formatCents(i.estimateCents)}` : '—'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {quote.customerNote && (
        <div className="text-sm">
          <div className="font-medium text-slate-900 mb-1">Vos précisions</div>
          <p className="text-slate-600 whitespace-pre-line">{quote.customerNote}</p>
        </div>
      )}
    </div>
  )
}
