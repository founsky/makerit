import { prisma } from '@/lib/prisma'
import { centsToInput } from '@/lib/shop/money'
import { getSettings } from '@/lib/shop/settings'
import { saveShippingMethod, deleteShippingMethod } from '../actions'
import { Field, btnPrimary, btnSecondary, card, inputCls } from '../ui'

type Method = Awaited<ReturnType<typeof load>>[number]
const load = () =>
  prisma.shippingMethod.findMany({ include: { rates: { orderBy: { maxWeightGrams: 'asc' } } }, orderBy: { sortOrder: 'asc' } })

function MethodForm({ m }: { m?: Method }) {
  return (
    <form action={saveShippingMethod} className={`${card} space-y-4`}>
      {m && <input type="hidden" name="id" value={m.id} />}
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Nom" className="sm:col-span-2"><input name="label" required defaultValue={m?.label} className={inputCls} /></Field>
        <Field label="Zone">
          <select name="zone" defaultValue={m?.zone ?? 'FR'} className={inputCls}>
            <option value="FR">France</option>
            <option value="EU">Europe</option>
          </select>
        </Field>
        <Field label="Ordre"><input name="sortOrder" type="number" defaultValue={m?.sortOrder ?? 9} className={inputCls} /></Field>
        <Field label="Description" className="sm:col-span-4"><input name="description" defaultValue={m?.description ?? ''} className={inputCls} /></Field>
        <Field label="Tranches de poids" hint="Une par ligne : poids max (g) = prix (€)" className="sm:col-span-2">
          <textarea
            name="rates"
            rows={6}
            className={`${inputCls} font-mono`}
            defaultValue={m?.rates.map((r) => `${r.maxWeightGrams} = ${centsToInput(r.priceCents)}`).join('\n') ?? '500 = 4,99\n1000 = 6,99'}
          />
        </Field>
        <div className="sm:col-span-2 space-y-3">
          <Field label="Offert à partir de (€ d’articles)" hint="Vide = jamais offert">
            <input name="freeAbove" inputMode="decimal" defaultValue={centsToInput(m?.freeAboveCents)} className={inputCls} />
          </Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={m?.active ?? true} /> Proposé aux clients</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pickup" defaultChecked={m?.pickup ?? false} /> Retrait (pas d’adresse demandée)</label>
        </div>
      </div>
      <div className="flex gap-2">
        <button className={btnPrimary}>{m ? 'Enregistrer' : 'Ajouter'}</button>
        {m && (
          <button formAction={deleteShippingMethod} className={btnSecondary}>Supprimer</button>
        )}
      </div>
    </form>
  )
}

export default async function AdminShipping() {
  const [methods, settings] = await Promise.all([load(), getSettings()])
  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Livraison</h1>
      <p className="text-sm text-slate-600">
        Le poids d’un colis = poids des articles + emballage ({settings.packagingGrams} g, modifiable dans Réglages). La première tranche dont le
        poids max couvre le colis s’applique ; au-delà de la dernière tranche, le mode n’est pas proposé.
        Les tarifs pré-remplis sont <strong>indicatifs</strong> : vérifiez-les sur les sites des transporteurs.
      </p>
      {methods.map((m) => <MethodForm key={m.id} m={m} />)}
      <h2 className="text-lg font-semibold text-slate-900 pt-4">Nouveau mode de livraison</h2>
      <MethodForm />
    </div>
  )
}
