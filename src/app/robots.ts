import type { MetadataRoute } from 'next'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://makerit.fr'

/**
 * /marketplace, /makers, /dashboard, /chat, /earnings, /profile, /requests
 * et /models exigent une session authentifiée (voir src/middleware.ts) :
 * un crawler anonyme y serait de toute façon redirigé vers /login.
 * On les bloque explicitement ici pour ne pas gaspiller le budget de
 * crawl de Googlebot sur des redirections.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/faq', '/cgu', '/confidentialite', '/login', '/register'],
      disallow: [
        '/api/',
        '/dashboard',
        '/chat',
        '/earnings',
        '/profile',
        '/requests',
        '/marketplace',
        '/makers',
        '/models',
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  }
}
