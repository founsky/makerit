import { getSettings } from '@/lib/shop/settings'
import { stripeEnabled } from '@/lib/shop/stripe'
import { saveShopSettings } from '../actions'
import { Field, Saved, btnPrimary, card, inputCls } from '../ui'

export default async function AdminSettings({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const { ok } = await searchParams
  const s = await getSettings()
  const mats = [...s.materials, { name: '', density: 1.24, pricePerKg: 20, colors: '', active: true }]
  const machines = [
    ...s.machines,
    { id: '', brand: '', model: '', buildX: 256, buildY: 256, buildZ: 256, materials: '', multicolor: false, note: '', active: true },
  ]

  return (
    <form action={saveShopSettings} className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Réglages</h1>
      <Saved show={!!ok} />

      <section className={`${card} grid gap-4 sm:grid-cols-2`}>
        <h2 className="sm:col-span-2 font-semibold text-slate-900">Boutique et mentions légales</h2>
        <Field label="Nom de la boutique"><input name="shopName" defaultValue={s.shopName} className={inputCls} /></Field>
        <Field label="Slogan"><input name="tagline" defaultValue={s.tagline} className={inputCls} /></Field>
        <Field label="Nom légal (vendeur)"><input name="legalName" defaultValue={s.legalName} className={inputCls} placeholder="Prénom Nom (EI)" /></Field>
        <Field label="SIRET"><input name="siret" defaultValue={s.siret} className={inputCls} /></Field>
        <Field label="Adresse du vendeur"><input name="address" defaultValue={s.address} className={inputCls} /></Field>
        <Field label="E-mail de contact"><input name="contactEmail" type="email" defaultValue={s.contactEmail} className={inputCls} /></Field>
        <Field label="Mention TVA" className="sm:col-span-2"><input name="vatNote" defaultValue={s.vatNote} className={inputCls} /></Field>
      </section>

      <section className={`${card} grid gap-4 sm:grid-cols-2`}>
        <h2 className="sm:col-span-2 font-semibold text-slate-900">Paiement</h2>
        <p className="sm:col-span-2 text-sm text-slate-600">
          Carte bancaire (Stripe) : {stripeEnabled() ? <span className="text-emerald-700 font-medium">activée</span> : <span className="text-amber-700 font-medium">désactivée — renseignez STRIPE_SECRET_KEY dans .env</span>}
        </p>
        <label className="sm:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="transferEnabled" defaultChecked={s.transferEnabled} /> Proposer le virement bancaire</label>
        <Field label="Coordonnées bancaires affichées après une commande par virement" className="sm:col-span-2">
          <textarea name="bankDetails" rows={4} defaultValue={s.bankDetails} className={`${inputCls} font-mono`} />
        </Field>
      </section>

      <section className={`${card} grid gap-4 sm:grid-cols-4`}>
        <h2 className="sm:col-span-4 font-semibold text-slate-900">Calcul des devis et expédition</h2>
        <Field label="Coût machine (€/h)" hint="Usure + électricité"><input name="machineHourly" defaultValue={s.machineHourly} className={inputCls} /></Field>
        <Field label="Coefficient de marge" hint="× (matière + machine)"><input name="marginMultiplier" defaultValue={s.marginMultiplier} className={inputCls} /></Field>
        <Field label="Préparation (€/fichier)"><input name="setupFee" defaultValue={s.setupFee} className={inputCls} /></Field>
        <Field label="Minimum par devis (€)"><input name="minQuote" defaultValue={s.minQuote} className={inputCls} /></Field>
        <Field label="Parois + dessus/dessous (mm)"><input name="wallMm" defaultValue={s.wallMm} className={inputCls} /></Field>
        <Field label="Validité d’un devis (j)"><input name="quoteValidityDays" defaultValue={s.quoteValidityDays} className={inputCls} /></Field>
        <Field label="Poids emballage (g)"><input name="packagingGrams" defaultValue={s.packagingGrams} className={inputCls} /></Field>
        <div />
        <Field label="Plateau X (mm)" hint="Par défaut, si aucune machine"><input name="buildX" defaultValue={s.buildX} className={inputCls} /></Field>
        <Field label="Plateau Y (mm)"><input name="buildY" defaultValue={s.buildY} className={inputCls} /></Field>
        <Field label="Plateau Z (mm)"><input name="buildZ" defaultValue={s.buildZ} className={inputCls} /></Field>
      </section>

      <section className={card}>
        <h2 className="font-semibold text-slate-900 mb-1">Matières proposées sur devis</h2>
        <p className="text-xs text-slate-500 mb-3">Laissez le nom vide pour supprimer une ligne. La dernière ligne sert à en ajouter une.</p>
        <div className="space-y-2">
          <div className="hidden sm:grid grid-cols-[110px_90px_90px_1fr_60px] gap-2 text-xs text-slate-500">
            <span>Nom</span><span>Densité g/cm³</span><span>€ / kg</span><span>Couleurs</span><span>Actif</span>
          </div>
          {mats.map((m, i) => (
            <div key={i} className="grid grid-cols-2 sm:grid-cols-[110px_90px_90px_1fr_60px] gap-2 items-center">
              <input name="mat_name" defaultValue={m.name} placeholder="Nouveau" className={`${inputCls} mt-0`} />
              <input name="mat_density" defaultValue={m.density} className={`${inputCls} mt-0`} />
              <input name="mat_price" defaultValue={m.pricePerKg} className={`${inputCls} mt-0`} />
              <input name="mat_colors" defaultValue={m.colors} className={`${inputCls} mt-0`} />
              <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="mat_active" value={i} defaultChecked={m.active} /> <span className="sm:hidden">Actif</span></label>
            </div>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className="font-semibold text-slate-900 mb-1">Imprimantes 3D</h2>
        <p className="text-xs text-slate-500 mb-3">
          Proposées au choix sur le devis impression 3D. Matières : noms séparés par des virgules, vide = toutes les matières actives.
          Laissez marque et modèle vides pour supprimer une ligne ; la dernière ligne sert à en ajouter une.
        </p>
        <div className="space-y-3">
          {machines.map((m, i) => (
            <div key={i} className="rounded-xl border border-slate-100 p-3 grid gap-2 grid-cols-2 sm:grid-cols-6 items-end">
              <input type="hidden" name="mac_id" value={m.id} />
              <Field label="Marque"><input name="mac_brand" defaultValue={m.brand} placeholder="Elegoo, Bambu Lab…" className={inputCls} /></Field>
              <Field label="Modèle" className="sm:col-span-2"><input name="mac_model" defaultValue={m.model} placeholder="Nouvelle machine" className={inputCls} /></Field>
              <Field label="X (mm)"><input name="mac_x" defaultValue={m.buildX} className={inputCls} /></Field>
              <Field label="Y (mm)"><input name="mac_y" defaultValue={m.buildY} className={inputCls} /></Field>
              <Field label="Z (mm)"><input name="mac_z" defaultValue={m.buildZ} className={inputCls} /></Field>
              <Field label="Matières" className="col-span-2 sm:col-span-2"><input name="mac_materials" defaultValue={m.materials} placeholder="Toutes" className={inputCls} /></Field>
              <Field label="Précision affichée" className="col-span-2 sm:col-span-2"><input name="mac_note" defaultValue={m.note} className={inputCls} /></Field>
              <label className="flex items-center gap-1 text-sm pb-2"><input type="checkbox" name="mac_multicolor" value={i} defaultChecked={m.multicolor} /> Multicolore</label>
              <label className="flex items-center gap-1 text-sm pb-2"><input type="checkbox" name="mac_active" value={i} defaultChecked={m.active} /> Active</label>
            </div>
          ))}
        </div>
      </section>

      <section className={`${card} grid gap-4 sm:grid-cols-3`}>
        <h2 className="sm:col-span-3 font-semibold text-slate-900">Usinage CNC</h2>
        <label className="sm:col-span-3 flex items-center gap-2 text-sm"><input type="checkbox" name="cncEnabled" defaultChecked={s.cnc.enabled} /> Proposer le devis CNC sur le site</label>
        <Field label="Machine" className="sm:col-span-3"><input name="cncMachineName" defaultValue={s.cnc.machineName} className={inputCls} /></Field>
        <Field label="Course X (mm)" hint="0 = pas encore connue"><input name="cncTravelX" defaultValue={s.cnc.travelX} className={inputCls} /></Field>
        <Field label="Course Y (mm)"><input name="cncTravelY" defaultValue={s.cnc.travelY} className={inputCls} /></Field>
        <Field label="Course Z (mm)"><input name="cncTravelZ" defaultValue={s.cnc.travelZ} className={inputCls} /></Field>
        <Field label="Matières usinables" className="sm:col-span-3"><input name="cncMaterials" defaultValue={s.cnc.materials} className={inputCls} /></Field>
        <Field label="Formats acceptés" hint="Parmi .step .stp .dxf .svg .stl .3mf .obj" className="sm:col-span-3"><input name="cncFileTypes" defaultValue={s.cnc.fileTypes} className={inputCls} /></Field>
        <Field label="Texte affiché au client (délai, conditions)" className="sm:col-span-3"><textarea name="cncNote" rows={2} defaultValue={s.cnc.note} className={inputCls} /></Field>
      </section>

      <button className={btnPrimary}>Enregistrer les réglages</button>
    </form>
  )
}
