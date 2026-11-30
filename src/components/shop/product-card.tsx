import Link from 'next/link'
import { formatCents } from '@/lib/shop/money'

export function productImages(images: string): string[] {
  try {
    const v = JSON.parse(images)
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function ProductCard({
  product,
}: {
  product: { slug: string; title: string; summary: string | null; priceCents: number; images: string; stock: number | null }
}) {
  const img = productImages(product.images)[0]
  const soldOut = product.stock === 0
  return (
    <Link href={`/boutique/${product.slug}`} className="group block rounded-2xl border border-slate-200 bg-white overflow-hidden hover:shadow-lg hover:border-indigo-200 transition">
      <div className="aspect-square bg-slate-50 flex items-center justify-center overflow-hidden">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={product.title} className="w-full h-full object-contain p-4 group-hover:scale-105 transition-transform" />
        ) : (
          <svg className="w-16 h-16 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-semibold text-slate-900 group-hover:text-indigo-700">{product.title}</h3>
        {product.summary && <p className="text-sm text-slate-500 mt-1 line-clamp-2">{product.summary}</p>}
        <div className="mt-3 flex items-center justify-between">
          <span className="font-bold text-slate-900">{formatCents(product.priceCents)}</span>
          {soldOut && <span className="text-xs font-medium text-red-600">Épuisé</span>}
        </div>
      </div>
    </Link>
  )
}
