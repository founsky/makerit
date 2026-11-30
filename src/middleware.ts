import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const PUBLIC_PATHS = ['/', '/login', '/register', '/faq', '/cgu', '/cgv', '/confidentialite', '/boutique', '/panier', '/devis', '/livraison']
// Pages de la boutique : elles gèrent elles-mêmes la connexion (redirection avec ?next=).
const PUBLIC_PREFIXES = ['/boutique/', '/commande', '/compte', '/admin', '/api/stripe/', '/api/quote/', '/api/files/']

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (
    PUBLIC_PATHS.includes(pathname) ||
    PUBLIC_PREFIXES.some((p) => pathname.startsWith(p)) ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/uploads') ||
    pathname === '/favicon.ico' ||
    pathname === '/sitemap.xml' ||
    pathname === '/robots.txt' ||
    pathname.startsWith('/icon') ||
    pathname.startsWith('/opengraph-image')
  ) {
    return NextResponse.next()
  }

  const sessionCookie = request.cookies.get(process.env.SESSION_NAME ?? 'makerit_session')
  if (!sessionCookie) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|uploads).*)'],
}
