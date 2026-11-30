import { prisma } from '@/lib/prisma'
import { splitList } from './settings'

/** Ligne de panier telle qu'envoyée par le navigateur. Les prix sont toujours recalculés côté serveur. */
export interface CartLine {
  productId: string
  quantity: number
  color?: string
  material?: string
}

export interface PricedLine {
  index: number // position dans le panier envoyé
  productId: string
  label: string
  options: string | null
  unitPriceCents: number
  quantity: number
  weightGrams: number
}

export function parseCart(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((l) => l && typeof l.productId === 'string')
    .map((l) => ({
      productId: String(l.productId),
      quantity: Math.min(99, Math.max(1, Math.floor(Number(l.quantity) || 1))),
      color: typeof l.color === 'string' ? l.color : undefined,
      material: typeof l.material === 'string' ? l.material : undefined,
    }))
    .slice(0, 50)
}

/** Recalcule le panier depuis la base : prix, poids, options valides, stock. */
export async function priceCart(lines: CartLine[]): Promise<{ lines: PricedLine[]; errors: string[] }> {
  const products = await prisma.product.findMany({ where: { id: { in: lines.map((l) => l.productId) } } })
  const errors: string[] = []
  const priced: PricedLine[] = []
  for (const [index, l] of lines.entries()) {
    const p = products.find((x) => x.id === l.productId)
    if (!p || !p.active) {
      errors.push('Un article n’est plus disponible et a été retiré.')
      continue
    }
    if (p.stock != null && p.stock < l.quantity) {
      errors.push(`Stock insuffisant pour « ${p.title} » (${p.stock} disponible${p.stock > 1 ? 's' : ''}).`)
      continue
    }
    const colors = splitList(p.colors)
    const materials = splitList(p.materials)
    const color = l.color && colors.includes(l.color) ? l.color : colors[0]
    const material = l.material && materials.includes(l.material) ? l.material : materials[0]
    const options = [material, color].filter(Boolean).join(' · ') || null
    priced.push({
      index,
      productId: p.id,
      label: p.title,
      options,
      unitPriceCents: p.priceCents,
      quantity: l.quantity,
      weightGrams: p.weightGrams,
    })
  }
  return { lines: priced, errors }
}

export function totals(lines: { unitPriceCents: number; quantity: number; weightGrams: number }[], packagingGrams: number) {
  const subtotalCents = lines.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0)
  const itemsWeight = lines.reduce((s, l) => s + l.weightGrams * l.quantity, 0)
  return { subtotalCents, weightGrams: itemsWeight + packagingGrams }
}
