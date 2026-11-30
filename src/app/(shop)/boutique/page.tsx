import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { ProductCard } from '@/components/shop/product-card'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Boutique', alternates: { canonical: '/boutique' } }

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ categorie?: string }> }) {
  const { categorie } = await searchParams
  const all = await prisma.product.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
  })
  const categories = [...new Set(all.map((p) => p.category).filter((c): c is string => Boolean(c)))].sort()
  const products = categorie ? all.filter((p) => p.category === categorie) : all

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-3xl font-bold text-slate-900">Boutique</h1>
      <p className="text-slate-500 mt-1">Chaque pièce est imprimée à la commande, dans la couleur de votre choix.</p>

      {categories.length > 1 && (
        <div className="flex flex-wrap gap-2 mt-6">
          <Link href="/boutique" className={`px-3 py-1.5 rounded-full text-sm border ${!categorie ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200 text-slate-600 hover:border-slate-400'}`}>
            Tout
          </Link>
          {categories.map((c) => (
            <Link
              key={c}
              href={`/boutique?categorie=${encodeURIComponent(c)}`}
              className={`px-3 py-1.5 rounded-full text-sm border ${categorie === c ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200 text-slate-600 hover:border-slate-400'}`}
            >
              {c}
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-6 grid-cols-2 lg:grid-cols-4 mt-8">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
      {products.length === 0 && <p className="text-slate-500 mt-8">Aucun produit pour le moment.</p>}

      <div className="mt-14 rounded-2xl bg-indigo-50 border border-indigo-100 p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <div className="font-semibold text-slate-900">Vous ne trouvez pas votre bonheur ?</div>
          <div className="text-sm text-slate-600">Envoyez votre propre fichier 3D et recevez un devis personnalisé.</div>
        </div>
        <Link href="/devis" className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-indigo-700 text-center">
          Demander un devis
        </Link>
      </div>
    </div>
  )
}
