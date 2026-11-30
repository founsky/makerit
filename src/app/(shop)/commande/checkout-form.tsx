'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { useCart } from '@/components/shop/cart-provider'
import { placeOrder, previewCart, previewQuoteShipping, type CartPreview } from '../actions'
import type { ShippingOption } from '@/lib/shop/shipping'
import { formatCents } from '@/lib/shop/money'
import { COUNTRIES } from '@/lib/shop/countries'

interface Defaults {
  shipName: string
  shipLine1: string
  shipLine2: string
  shipPostalCode: string
  shipCity: string
  shipCountry: string
  phone: string
}

const input = 'mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500'

export function CheckoutForm({
  quote,
  stripe,
  transfer,
  defaults,
}: {
  quote: { id: string; number: string; priceCents: number; summary: string } | null
  stripe: boolean
  transfer: boolean
  defaults: Defaults
}) {
  const { lines, ready, clear } = useCart()
  const [form, setForm] = useState(defaults)
  const [preview, setPreview] = useState<CartPreview | null>(null)
  const [shipping, setShipping] = useState<ShippingOption[] | null>(null)
  const [shippingCode, setShippingCode] = useState('')
  const [payment, setPayment] = useState<'STRIPE' | 'TRANSFER'>(stripe ? 'STRIPE' : 'TRANSFER')
  const [note, setNote] = useState('')
  const [cgv, setCgv] = useState(false)
  const [submitting, startSubmit] = useTransition()

  useEffect(() => {
    if (!quote && !ready) return
    let cancelled = false
    ;(async () => {
      if (quote) {
        const r = await previewQuoteShipping(quote.id, form.shipCountry)
        if (!cancelled) setShipping(r.shipping)
      } else {
        const p = await previewCart(lines, form.shipCountry)
        if (!cancelled) {
          setPreview(p)
          setShipping(p.shipping)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [quote, ready, lines, form.shipCountry])

  useEffect(() => {
    if (shipping && !shipping.some((s) => s.code === shippingCode)) {
      const firstPaid = shipping.find((s) => !s.pickup) ?? shipping[0]
      setShippingCode(firstPaid?.code ?? '')
    }
  }, [shipping, shippingCode])

  const selected = shipping?.find((s) => s.code === shippingCode)
  const subtotal = quote ? quote.priceCents : preview?.subtotalCents ?? 0
  const total = subtotal + (selected?.priceCents ?? 0)
  const needsAddress = !selected?.pickup
  const set = (k: keyof Defaults) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value })

  if (!quote && ready && lines.length === 0) {
    return (
      <p className="text-slate-600">
        Votre panier est vide. <Link href="/boutique" className="text-indigo-600 hover:underline">Retour à la boutique</Link>
      </p>
    )
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    startSubmit(async () => {
      const res = await placeOrder({
        source: quote ? 'quote' : 'cart',
        quoteId: quote?.id,
        cart: quote ? undefined : lines,
        shippingCode,
        paymentMethod: payment,
        ...form,
        customerNote: note,
        acceptCgv: cgv,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      if (!quote) clear()
      window.location.href = res.redirect
    })
  }

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-8">
        <section>
          <h2 className="text-lg font-semibold text-slate-900 mb-3">1. Livraison</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-slate-700 sm:col-span-2">Pays
              <select value={form.shipCountry} onChange={set('shipCountry')} className={input}>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-4 space-y-2">
            {shipping === null && <p className="text-sm text-slate-400">Calcul des frais de port…</p>}
            {shipping?.length === 0 && <p className="text-sm text-amber-700">Aucun mode de livraison disponible pour ce colis et ce pays.</p>}
            {shipping?.map((s) => (
              <label key={s.code} className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer ${shippingCode === s.code ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-200 hover:border-slate-300'}`}>
                <input type="radio" name="shipping" className="mt-1" checked={shippingCode === s.code} onChange={() => setShippingCode(s.code)} />
                <span className="flex-1">
                  <span className="block text-sm font-medium text-slate-900">{s.label}</span>
                  {s.description && <span className="block text-xs text-slate-500">{s.description}</span>}
                </span>
                <span className="text-sm font-semibold whitespace-nowrap">{s.priceCents === 0 ? (s.free ? 'Offert' : 'Gratuit') : formatCents(s.priceCents)}</span>
              </label>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900 mb-3">2. {needsAddress ? 'Adresse de livraison' : 'Coordonnées'}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-slate-700 sm:col-span-2">Nom complet
              <input required value={form.shipName} onChange={set('shipName')} className={input} autoComplete="name" />
            </label>
            {needsAddress && (
              <>
                <label className="text-sm text-slate-700 sm:col-span-2">Adresse
                  <input required value={form.shipLine1} onChange={set('shipLine1')} className={input} autoComplete="address-line1" />
                </label>
                <label className="text-sm text-slate-700 sm:col-span-2">Complément (facultatif)
                  <input value={form.shipLine2} onChange={set('shipLine2')} className={input} autoComplete="address-line2" />
                </label>
                <label className="text-sm text-slate-700">Code postal
                  <input required value={form.shipPostalCode} onChange={set('shipPostalCode')} className={input} autoComplete="postal-code" />
                </label>
                <label className="text-sm text-slate-700">Ville
                  <input required value={form.shipCity} onChange={set('shipCity')} className={input} autoComplete="address-level2" />
                </label>
              </>
            )}
            <label className="text-sm text-slate-700 sm:col-span-2">Téléphone {needsAddress ? '(pour le transporteur)' : '(pour convenir du retrait)'}
              <input type="tel" value={form.phone} onChange={set('phone')} className={input} autoComplete="tel" required={!needsAddress} />
            </label>
            {shippingCode === 'MONDIAL_RELAY' && (
              <p className="sm:col-span-2 text-xs text-slate-500">Le point relais le plus proche de cette adresse sera choisi ; précisez-en un autre dans la note si vous préférez.</p>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-900 mb-3">3. Paiement</h2>
          <div className="space-y-2">
            {stripe && (
              <label className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer ${payment === 'STRIPE' ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-200'}`}>
                <input type="radio" name="payment" checked={payment === 'STRIPE'} onChange={() => setPayment('STRIPE')} />
                <span className="text-sm font-medium">Carte bancaire <span className="text-slate-500 font-normal">(paiement sécurisé Stripe)</span></span>
              </label>
            )}
            {transfer && (
              <label className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer ${payment === 'TRANSFER' ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-200'}`}>
                <input type="radio" name="payment" checked={payment === 'TRANSFER'} onChange={() => setPayment('TRANSFER')} />
                <span className="text-sm font-medium">Virement bancaire <span className="text-slate-500 font-normal">(coordonnées affichées après la commande, impression lancée à réception)</span></span>
              </label>
            )}
            {!stripe && !transfer && <p className="text-sm text-amber-700">Aucun moyen de paiement n’est configuré.</p>}
          </div>
          <label className="block text-sm text-slate-700 mt-4">Note pour la commande (facultatif)
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={input} />
          </label>
        </section>
      </div>

      <aside className="rounded-2xl border border-slate-200 p-5 h-fit space-y-3 lg:sticky lg:top-24">
        <h2 className="font-semibold text-slate-900">Récapitulatif</h2>
        {quote ? (
          <div className="text-sm flex justify-between gap-3">
            <span className="text-slate-600">Devis {quote.number}<br /><span className="text-xs text-slate-400">{quote.summary}</span></span>
            <span>{formatCents(quote.priceCents)}</span>
          </div>
        ) : (
          <ul className="space-y-2 text-sm">
            {preview?.lines.map((l) => (
              <li key={l.index} className="flex justify-between gap-3">
                <span className="text-slate-600">{l.quantity} × {l.title}{l.options && <span className="block text-xs text-slate-400">{l.options}</span>}</span>
                <span>{formatCents(l.unitPriceCents * l.quantity)}</span>
              </li>
            ))}
          </ul>
        )}
        {preview?.errors.map((e) => <p key={e} className="text-xs text-amber-700">{e}</p>)}
        <div className="border-t border-slate-100 pt-3 space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-slate-600">Sous-total</span><span>{formatCents(subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-slate-600">Livraison</span><span>{selected ? (selected.priceCents ? formatCents(selected.priceCents) : selected.free ? 'Offerte' : 'Gratuite') : '—'}</span></div>
          <div className="flex justify-between text-base font-bold pt-1"><span>Total</span><span>{formatCents(total)}</span></div>
        </div>
        <label className="flex items-start gap-2 text-xs text-slate-600 pt-2">
          <input type="checkbox" checked={cgv} onChange={(e) => setCgv(e.target.checked)} className="mt-0.5" />
          <span>
            J’accepte les <Link href="/cgv" target="_blank" className="text-indigo-600 underline">conditions générales de vente</Link>.
            {quote && ' Pièce fabriquée selon mes spécifications : pas de droit de rétractation.'}
          </span>
        </label>
        <button
          type="submit"
          disabled={submitting || !selected || (!stripe && !transfer)}
          className="w-full bg-indigo-600 text-white px-5 py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? 'Validation…' : payment === 'STRIPE' ? `Payer ${formatCents(total)}` : 'Valider la commande'}
        </button>
      </aside>
    </form>
  )
}
