import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getSettings, SERVICE_LABELS } from '@/lib/shop/settings'
import { centsToInput, formatCents, formatGrams, formatMinutes } from '@/lib/shop/money'
import { formatDate } from '@/lib/utils'
import { QUOTE_STATUS, ORDER_STATUS, StatusBadge } from '@/lib/shop/status'
import { QUALITIES, type Quality } from '@/lib/shop/pricing'
import { sendQuote, setQuoteStatus } from '../../actions'
import { Field, Saved, btnPrimary, btnSecondary, card, inputCls } from '../../ui'
import { ModelPreview } from '@/components/model-preview'
import { modelFormatOf } from '@/lib/model-format'

export default async function AdminQuoteDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params
  const { ok } = await searchParams
  const [quote, settings] = await Promise.all([
    prisma.quote.findUnique({ where: { id }, include: { user: true, items: true, order: true } }),
    getSettings(),
  ])
  if (!quote) notFound()

  const estGrams = quote.items.reduce((s, i) => s + (i.estimateGrams ?? 0) * i.quantity, 0)
  const estMinutes = quote.items.reduce((s, i) => s + (i.estimateMinutes ?? 0) * i.quantity, 0)
  const editable = !quote.order && ['PENDING', 'QUOTED'].includes(quote.status)

  return (
    <div className="max-w-5xl space-y-6">
      <Link href="/admin/devis" className="text-sm text-slate-500 hover:text-indigo-600">← Devis</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Devis {quote.number}</h1>
        <StatusBadge map={QUOTE_STATUS} status={quote.status} />
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${quote.service === 'CNC' ? 'bg-amber-50 text-amber-800' : 'bg-indigo-50 text-indigo-700'}`}>
          {SERVICE_LABELS[quote.service] ?? quote.service}{quote.machine ? ` · ${quote.machine}` : ''}
        </span>
        {quote.order && (
          <Link href={`/admin/commandes/${quote.order.id}`} className="text-sm text-indigo-600 hover:underline">
            Commande {quote.order.number} <StatusBadge map={ORDER_STATUS} status={quote.order.status} />
          </Link>
        )}
      </div>
      <Saved show={!!ok} text="Devis envoyé : le client le voit dans son compte." />

      <div className="grid gap-4 sm:grid-cols-3 text-sm">
        <div className={card}>
          <div className="text-slate-500 text-xs">Client</div>
          <div className="font-medium">{quote.user.name}</div>
          <div className="text-slate-500 break-all">{quote.user.email}</div>
          {quote.user.phone && <div className="text-slate-500">{quote.user.phone}</div>}
        </div>
        <div className={card}>
          <div className="text-slate-500 text-xs">Estimation automatique</div>
          <div className="font-bold text-lg">{quote.estimateCents != null ? formatCents(quote.estimateCents) : '—'}</div>
          <div className="text-slate-500">
            {quote.service === 'CNC' ? 'Usinage : chiffrage manuel' : `${formatGrams(estGrams)} · ${formatMinutes(estMinutes)} machine`}
          </div>
        </div>
        <div className={card}>
          <div className="text-slate-500 text-xs">Reçu le</div>
          <div className="font-medium">{formatDate(quote.createdAt)}</div>
          {quote.validUntil && <div className="text-slate-500">Valable jusqu’au {formatDate(quote.validUntil)}</div>}
        </div>
      </div>

      {quote.customerNote && (
        <div className={card}>
          <div className="text-xs text-slate-500 mb-1">Message du client</div>
          <p className="text-sm whitespace-pre-line">{quote.customerNote}</p>
        </div>
      )}

      <div className="space-y-4">
        {quote.items.map((i) => (
          <div key={i.id} className={`${card} grid gap-4 md:grid-cols-[260px_1fr]`}>
            {modelFormatOf(i.filePath) ? (
              // L'URL /api/files/<clé> garde l'extension, mais on passe le format explicitement
              <ModelPreview url={`/api/files/${i.filePath}`} format={modelFormatOf(i.filePath)!} color={i.color} />
            ) : (
              <div className="h-48 rounded-xl bg-slate-50 flex items-center justify-center text-xs text-slate-400">Pas d’aperçu ({i.filePath.split('.').pop()})</div>
            )}
            <div className="text-sm space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-medium break-all">{i.fileName}</span>
                <a href={`/api/files/${i.filePath}?download`} className="text-indigo-600 hover:underline text-xs">Télécharger</a>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-600">
                <div><span className="text-xs text-slate-400 block">Matière</span>{i.material}{i.color && ` · ${i.color}`}</div>
                {quote.service !== 'CNC' && (
                  <>
                    <div><span className="text-xs text-slate-400 block">Qualité</span>{QUALITIES[i.quality as Quality]?.label ?? i.quality}</div>
                    <div><span className="text-xs text-slate-400 block">Remplissage</span>{i.infill} %</div>
                  </>
                )}
                <div><span className="text-xs text-slate-400 block">Quantité</span>{i.quantity}</div>
              </div>
              {i.sizeX != null && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-slate-600">
                  <div><span className="text-xs text-slate-400 block">Dimensions</span>{i.sizeX.toFixed(1)} × {i.sizeY!.toFixed(1)} × {i.sizeZ!.toFixed(1)} mm</div>
                  <div><span className="text-xs text-slate-400 block">Volume / surface</span>{i.volumeCm3!.toFixed(1)} cm³ · {i.areaCm2!.toFixed(0)} cm²</div>
                  {quote.service !== 'CNC' && (
                    <>
                      <div><span className="text-xs text-slate-400 block">Matière / pièce</span>{formatGrams(i.estimateGrams ?? 0)} · {formatMinutes(i.estimateMinutes ?? 0)}</div>
                      <div><span className="text-xs text-slate-400 block">Estimation ligne</span>{i.estimateCents != null ? formatCents(i.estimateCents) : '—'}</div>
                    </>
                  )}
                </div>
              )}
              {i.warning && <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">{i.warning}</p>}
            </div>
          </div>
        ))}
      </div>

      {editable && (
        <form action={sendQuote} className={`${card} space-y-4`}>
          <h2 className="font-semibold text-slate-900">{quote.status === 'QUOTED' ? 'Modifier la proposition' : 'Envoyer le devis'}</h2>
          <p className="text-xs text-slate-500">
            Conseil : passez les fichiers dans ElegooSlicer et reprenez le poids et le temps réels. Prix hors frais de port, qui seront calculés à la commande à partir du poids indiqué ici.
          </p>
          <input type="hidden" name="id" value={quote.id} />
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label="Prix total (€)">
              <input name="price" required defaultValue={centsToInput(quote.priceCents ?? quote.estimateCents)} className={inputCls} inputMode="decimal" />
            </Field>
            <Field label="Poids expédié (g)" hint="Pièces seules, sans emballage">
              <input name="weightGrams" type="number" min={1} required defaultValue={quote.weightGrams ?? Math.max(10, Math.ceil(estGrams * 1.1))} className={inputCls} />
            </Field>
            <Field label="Délai (jours ouvrés)">
              <input name="leadTimeDays" type="number" min={0} defaultValue={quote.leadTimeDays ?? Math.max(2, Math.ceil(estMinutes / 60 / 8) + 1)} className={inputCls} />
            </Field>
            <Field label="Validité (jours)">
              <input name="validityDays" type="number" min={1} defaultValue={settings.quoteValidityDays} className={inputCls} />
            </Field>
          </div>
          <Field label="Message au client (optionnel)">
            <textarea name="adminNote" rows={3} defaultValue={quote.adminNote ?? ''} className={inputCls} placeholder="Orientation, conseils, remarques…" />
          </Field>
          <button className={btnPrimary}>{quote.status === 'QUOTED' ? 'Mettre à jour' : 'Envoyer le devis'}</button>
        </form>
      )}

      {editable && (
        <form action={setQuoteStatus} className="flex gap-2">
          <input type="hidden" name="id" value={quote.id} />
          <input type="hidden" name="status" value="DECLINED" />
          <button className={btnSecondary}>Marquer refusé / impossible</button>
        </form>
      )}
    </div>
  )
}
