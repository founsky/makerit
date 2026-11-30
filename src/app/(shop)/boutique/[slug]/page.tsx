import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { splitList } from '@/lib/shop/settings'
import { formatCents, formatGrams } from '@/lib/shop/money'
import { productImages } from '@/components/shop/product-card'
import { AddToCart } from './add-to-cart'
import { Gallery } from './gallery'
import { SelectedColorProvider } from './selected-color'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const p = await prisma.product.findUnique({ where: { slug } })
  if (!p) return {}
  return { title: p.title, description: p.summary ?? undefined, alternates: { canonical: `/boutique/${p.slug}` } }
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params
  const p = await prisma.product.findUnique({ where: { slug } })
  if (!p || !p.active) notFound()

  const images = productImages(p.images)
  const colors = splitList(p.colors)
  const materials = splitList(p.materials)

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <nav className="text-sm text-slate-500 mb-6">
        <Link href="/boutique" className="hover:text-indigo-600">Boutique</Link>
        {p.category && <> / <Link href={`/boutique?categorie=${encodeURIComponent(p.category)}`} className="hover:text-indigo-600">{p.category}</Link></>}
      </nav>
      <SelectedColorProvider initial={colors[0]}>
      <div className="grid gap-10 md:grid-cols-2">
        <Gallery images={images} title={p.title} modelPath={p.modelPath} />
        <div>
          <h1 className="text-3xl font-bold text-slate-900">{p.title}</h1>
          {p.summary && <p className="text-slate-500 mt-2">{p.summary}</p>}
          <div className="text-3xl font-bold text-slate-900 mt-6">{formatCents(p.priceCents)}</div>

          <AddToCart productId={p.id} colors={colors} materials={materials} stock={p.stock} />

          <dl className="mt-8 grid grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-slate-500">Fabrication</dt>
              <dd className="font-medium text-slate-900">
                {p.stock != null && p.stock > 0 ? 'En stock' : `Imprimé sous ${p.leadTimeDays} jour${p.leadTimeDays > 1 ? 's' : ''} ouvré${p.leadTimeDays > 1 ? 's' : ''}`}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-slate-500">Poids d’expédition</dt>
              <dd className="font-medium text-slate-900">{formatGrams(p.weightGrams)}</dd>
            </div>
          </dl>

          {p.description && (
            <div className="mt-8 text-slate-700 whitespace-pre-line leading-relaxed">{p.description}</div>
          )}
          <p className="mt-8 text-sm text-slate-500">
            Frais de port calculés au panier selon le poids et le mode de livraison.{' '}
            <Link href="/livraison" className="text-indigo-600 hover:underline">Détails</Link>
          </p>
        </div>
      </div>
      </SelectedColorProvider>
    </div>
  )
}
