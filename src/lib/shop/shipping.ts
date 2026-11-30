import { prisma } from '@/lib/prisma'
import { countryZone } from './countries'

export interface ShippingOption {
  code: string
  label: string
  description: string | null
  pickup: boolean
  priceCents: number
  free: boolean
}

/**
 * Options de livraison disponibles pour un colis.
 * Le poids facturé = poids des articles + emballage. Une méthode est proposée
 * si une tranche de poids la couvre ; elle devient gratuite au-delà de son seuil.
 */
export async function shippingOptions(params: {
  country: string
  weightGrams: number
  subtotalCents: number
}): Promise<ShippingOption[]> {
  const zone = countryZone(params.country)
  if (!zone) return []
  const methods = await prisma.shippingMethod.findMany({
    where: { active: true, zone },
    include: { rates: { orderBy: { maxWeightGrams: 'asc' } } },
    orderBy: { sortOrder: 'asc' },
  })
  const options: ShippingOption[] = []
  for (const m of methods) {
    const rate = m.rates.find((r) => r.maxWeightGrams >= params.weightGrams)
    if (!rate) continue
    const free = m.freeAboveCents != null && params.subtotalCents >= m.freeAboveCents
    options.push({
      code: m.code,
      label: m.label,
      description: m.description,
      pickup: m.pickup,
      priceCents: free ? 0 : rate.priceCents,
      free,
    })
  }
  return options
}
