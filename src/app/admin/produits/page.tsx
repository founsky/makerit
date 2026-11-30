import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { formatCents } from '@/lib/shop/money'
import { productImages } from '@/components/shop/product-card'
import { btnPrimary } from '../ui'

export default async function AdminProducts() {
  const products = await prisma.product.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] })
  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-slate-900">Produits</h1>
        <Link href="/admin/produits/nouveau" className={btnPrimary}>+ Nouveau produit</Link>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
        {products.map((p) => {
          const img = productImages(p.images)[0]
          return (
            <Link key={p.id} href={`/admin/produits/${p.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50">
              <div className="w-12 h-12 rounded-lg bg-slate-50 border border-slate-100 overflow-hidden shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {img && <img src={img} alt="" className="w-full h-full object-contain" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-slate-900">{p.title}</div>
                <div className="text-xs text-slate-500">{p.category ?? 'Sans catégorie'} · {p.weightGrams} g · {p.stock == null ? 'à la demande' : `stock ${p.stock}`}</div>
              </div>
              {!p.active && <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">Masqué</span>}
              {p.featured && <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full">À la une</span>}
              <span className="font-semibold w-20 text-right">{formatCents(p.priceCents)}</span>
            </Link>
          )
        })}
        {products.length === 0 && <p className="px-4 py-6 text-center text-slate-500 text-sm">Aucun produit.</p>}
      </div>
    </div>
  )
}
