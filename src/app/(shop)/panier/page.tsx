'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useCart } from '@/components/shop/cart-provider'
import { previewCart, type CartPreview } from '../actions'
import { formatCents, formatGrams } from '@/lib/shop/money'
import { COUNTRIES } from '@/lib/shop/countries'

export default function CartPage() {
  const { lines, ready, setQuantity, remove } = useCart()
  const [country, setCountry] = useState('FR')
  const [preview, setPreview] = useState<CartPreview | null>(null)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    if (!ready) return
    startTransition(async () => setPreview(await previewCart(lines, country)))
  }, [lines, country, ready])

  if (ready && lines.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Votre panier est vide</h1>
        <p className="text-slate-500 mt-2">Parcourez la boutique ou envoyez votre propre fichier 3D.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/boutique" className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-indigo-700">Boutique</Link>
          <Link href="/devis" className="border border-slate-200 px-5 py-2.5 rounded-xl font-semibold text-slate-700 hover:bg-slate-50">Demander un devis</Link>
        </div>
      </div>
    )
  }

  const cheapest = preview?.shipping.length ? Math.min(...preview.shipping.map((s) => s.priceCents)) : null
  const cheapestPaid = preview?.shipping.filter((s) => !s.pickup).map((s) => s.priceCents)

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-3xl font-bold text-slate-900 mb-8">Panier</h1>
      {preview?.errors.map((e) => (
        <div key={e} className="mb-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-3">{e}</div>
      ))}
      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <ul className="divide-y divide-slate-100 border-y border-slate-100">
          {!preview && <li className="py-10 text-center text-slate-400 text-sm">Chargement…</li>}
          {preview?.lines.map((l) => (
            <li key={l.index} className="py-4 flex gap-4">
              <Link href={`/boutique/${l.slug}`} className="w-20 h-20 shrink-0 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden">
                {l.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.image} alt="" className="w-full h-full object-contain p-1" />
                )}
              </Link>
              <div className="flex-1 min-w-0">
                <Link href={`/boutique/${l.slug}`} className="font-medium text-slate-900 hover:text-indigo-700">{l.title}</Link>
                {l.options && <div className="text-sm text-slate-500">{l.options}</div>}
                <div className="mt-2 flex items-center gap-3">
                  <div className="inline-flex items-center rounded-lg border border-slate-200">
                    <button type="button" className="px-2.5 py-1 text-slate-600 hover:bg-slate-50" onClick={() => setQuantity(l.index, l.quantity - 1)} aria-label="Diminuer">−</button>
                    <span className="px-2 text-sm w-8 text-center">{l.quantity}</span>
                    <button type="button" className="px-2.5 py-1 text-slate-600 hover:bg-slate-50" onClick={() => setQuantity(l.index, l.quantity + 1)} aria-label="Augmenter">+</button>
                  </div>
                  <button type="button" className="text-sm text-slate-400 hover:text-red-600" onClick={() => remove(l.index)}>Retirer</button>
                </div>
              </div>
              <div className="font-semibold text-slate-900 whitespace-nowrap">{formatCents(l.unitPriceCents * l.quantity)}</div>
            </li>
          ))}
        </ul>

        <aside className="rounded-2xl border border-slate-200 p-5 h-fit space-y-4">
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Sous-total</span>
            <span className="font-semibold">{preview ? formatCents(preview.subtotalCents) : '…'}</span>
          </div>
          <div>
            <label htmlFor="country" className="text-sm text-slate-600">Livraison vers</label>
            <select id="country" value={country} onChange={(e) => setCountry(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
              {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </div>
          {preview && (
            <ul className="space-y-1.5 text-sm">
              {preview.shipping.map((s) => (
                <li key={s.code} className="flex justify-between gap-3">
                  <span className="text-slate-600">{s.label}</span>
                  <span className="whitespace-nowrap">{s.priceCents === 0 ? (s.free ? 'Offert' : 'Gratuit') : formatCents(s.priceCents)}</span>
                </li>
              ))}
              {preview.shipping.length === 0 && <li className="text-amber-700">Aucun mode de livraison pour ce colis — contactez-nous.</li>}
              <li className="text-xs text-slate-400 pt-1">Poids du colis : {formatGrams(preview.weightGrams)} (emballage compris)</li>
            </ul>
          )}
          <div className="flex justify-between border-t border-slate-100 pt-4">
            <span className="font-semibold">Total estimé</span>
            <span className="font-bold text-lg">
              {preview ? formatCents(preview.subtotalCents + (cheapestPaid?.length ? Math.min(...cheapestPaid) : cheapest ?? 0)) : '…'}
            </span>
          </div>
          <p className="text-xs text-slate-400 -mt-2">Avec la livraison la moins chère. Vous choisirez à l’étape suivante.</p>
          <Link
            href="/commande"
            aria-disabled={!preview || preview.lines.length === 0 || pending}
            className={`block text-center bg-indigo-600 text-white px-5 py-3 rounded-xl font-semibold hover:bg-indigo-700 ${!preview || preview.lines.length === 0 ? 'pointer-events-none opacity-50' : ''}`}
          >
            Commander
          </Link>
        </aside>
      </div>
    </div>
  )
}
