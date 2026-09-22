import type { MetadataRoute } from 'next'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://makerit.fr'

/**
 * Sitemap statique des pages publiques.
 *
 * Limite connue : /marketplace, /makers et leurs pages de détail
 * ([modelId] / [makerId]) sont protégées par le middleware
 * d'authentification (src/middleware.ts) et redirigent vers /login
 * pour tout visiteur non connecté. Elles ne peuvent donc pas être
 * indexées par Google tant qu'elles restent derrière ce mur
 * d'authentification, et ne sont volontairement pas listées ici
 * (les y ajouter enverrait Googlebot vers des redirections 3xx,
 * ce qui gaspille le budget de crawl et nuit au SEO).
 * Si ces pages deviennent consultables publiquement, il faudra
 * générer dynamiquement leurs URLs ici à partir de Prisma
 * (ex: prisma.model.findMany({ where: { isPublic: true } })).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date()

  return [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${siteUrl}/register`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${siteUrl}/login`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${siteUrl}/faq`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${siteUrl}/cgu`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.2,
    },
    {
      url: `${siteUrl}/confidentialite`,
      lastModified: now,
      changeFrequency: 'yearly',
      priority: 0.2,
    },
  ]
}
