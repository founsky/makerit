import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { centsToInput } from '@/lib/shop/money'
import { productImages } from '@/components/shop/product-card'
import { saveProduct, deleteProduct } from '../../actions'
import { Field, Saved, btnPrimary, btnSecondary, card, inputCls } from '../../ui'
import { DirectUpload } from '../../direct-upload'

export default async function AdminProductEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params
  const { ok } = await searchParams
  const isNew = id === 'nouveau'
  const p = isNew ? null : await prisma.product.findUnique({ where: { id } })
  if (!isNew && !p) notFound()
  const images = p ? productImages(p.images) : []

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin/produits" className="text-sm text-slate-500 hover:text-indigo-600">← Produits</Link>
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">{isNew ? 'Nouveau produit' : p!.title}</h1>
        {p && p.active && <Link href={`/boutique/${p.slug}`} className="text-sm text-indigo-600 hover:underline" target="_blank">Voir en boutique ↗</Link>}
      </div>
      <Saved show={!!ok} />

      <form action={saveProduct} className="space-y-6">
        {p && <input type="hidden" name="id" value={p.id} />}
        <div className={`${card} grid gap-4 sm:grid-cols-2`}>
          <Field label="Titre" className="sm:col-span-2"><input name="title" required defaultValue={p?.title} className={inputCls} /></Field>
          <Field label="Accroche" className="sm:col-span-2"><input name="summary" defaultValue={p?.summary ?? ''} className={inputCls} /></Field>
          <Field label="Description" className="sm:col-span-2"><textarea name="description" rows={5} defaultValue={p?.description ?? ''} className={inputCls} /></Field>
          <Field label="Catégorie"><input name="category" defaultValue={p?.category ?? ''} className={inputCls} placeholder="Gaming, Décoration…" /></Field>
          <Field label="Adresse (slug)" hint="Laisser vide pour la générer depuis le titre"><input name="slug" defaultValue={p?.slug ?? ''} className={inputCls} /></Field>
        </div>

        <div className={`${card} grid gap-4 sm:grid-cols-3`}>
          <Field label="Prix TTC (€)"><input name="price" required inputMode="decimal" defaultValue={centsToInput(p?.priceCents)} className={inputCls} /></Field>
          <Field label="Poids expédié (g)" hint="Une unité, sans emballage"><input name="weightGrams" type="number" min={1} required defaultValue={p?.weightGrams ?? 100} className={inputCls} /></Field>
          <Field label="Délai de fabrication (j)"><input name="leadTimeDays" type="number" min={0} defaultValue={p?.leadTimeDays ?? 3} className={inputCls} /></Field>
          <Field label="Couleurs proposées" hint="Séparées par des virgules" className="sm:col-span-2"><input name="colors" defaultValue={p?.colors ?? ''} className={inputCls} placeholder="Noir, Blanc, Orange" /></Field>
          <Field label="Matières"><input name="materials" defaultValue={p?.materials ?? 'PLA'} className={inputCls} /></Field>
          <Field label="Stock" hint="Vide = fabriqué à la demande"><input name="stock" type="number" min={0} defaultValue={p?.stock ?? ''} className={inputCls} /></Field>
          <Field label="Ordre d’affichage"><input name="sortOrder" type="number" defaultValue={p?.sortOrder ?? 0} className={inputCls} /></Field>
          <div className="flex flex-col justify-end gap-2 text-sm pb-1">
            <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> En vente</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="featured" defaultChecked={p?.featured ?? false} /> À la une</label>
          </div>
        </div>

        <div className={`${card} space-y-4`}>
          <h2 className="font-semibold text-slate-900 text-sm">Photos et modèle 3D</h2>
          {images.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {images.map((src) => (
                <label key={src} className="text-xs text-slate-500 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="w-24 h-24 object-contain rounded-lg border border-slate-200 bg-slate-50" />
                  <span className="flex items-center gap-1 mt-1 justify-center"><input type="checkbox" name="removeImage" value={src} /> retirer</span>
                </label>
              ))}
            </div>
          )}
          <Field label="Ajouter des photos" hint="PNG, JPG ou WebP, 10 Mo max ; la première sert de vignette">
            <DirectUpload name="uploadedImages" kind="image" multiple accept="image/png,image/jpeg,image/webp" />
          </Field>
          <Field label="Fichier STL ou 3MF pour l’aperçu 3D (optionnel, public)" hint={p?.modelPath ? `Actuel : ${p.modelPath}` : 'Les visiteurs pourront le faire tourner — ne mettez pas un fichier que vous ne voulez pas partager.'}>
            <DirectUpload name="uploadedModel" kind="model" accept=".stl,.3mf" />
          </Field>
          {p?.modelPath && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="removeModel" /> Retirer l’aperçu 3D</label>}
        </div>

        <button className={btnPrimary}>Enregistrer</button>
      </form>

      {p && (
        <form action={deleteProduct}>
          <input type="hidden" name="id" value={p.id} />
          <button className={btnSecondary}>Supprimer (ou masquer s’il a déjà été commandé)</button>
        </form>
      )}
    </div>
  )
}
