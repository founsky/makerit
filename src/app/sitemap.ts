import type { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://makerit.fr'

export const dynamic = 'force-dynamic'

/** Pages publiques de la boutique + une entrée par produit en vente. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()
  const pages: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${siteUrl}/boutique`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${siteUrl}/devis`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${siteUrl}/devis/impression-3d`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${siteUrl}/devis/cnc`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${siteUrl}/livraison`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${siteUrl}/faq`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${siteUrl}/cgv`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${siteUrl}/confidentialite`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
  ]
  try {
    const products = await prisma.product.findMany({ where: { active: true }, select: { slug: true, updatedAt: true } })
    for (const p of products) {
      pages.push({ url: `${siteUrl}/boutique/${p.slug}`, lastModified: p.updatedAt, changeFrequency: 'weekly', priority: 0.7 })
    }
  } catch {
    /* base indisponible au build : sitemap statique */
  }
  return pages
}
