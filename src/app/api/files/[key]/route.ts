import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'
import { readPrivateFile, privateFileUrl } from '@/lib/shop/storage'

/** Fichier de devis : visible par l'admin et par le client propriétaire du devis. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  const session = await getSession()
  if (!session.userId) return new NextResponse('Non authentifié', { status: 401 })

  const item = await prisma.quoteItem.findFirst({ where: { filePath: key }, include: { quote: true } })
  if (!item) return new NextResponse('Introuvable', { status: 404 })
  if (session.role !== 'ADMIN' && item.quote.userId !== session.userId) return new NextResponse('Interdit', { status: 403 })

  const download = request.nextUrl.searchParams.has('download')
  try {
    // Production : redirection vers une URL signée de 5 min (Vercel limite les réponses à 4,5 Mo)
    const signed = await privateFileUrl(key, download ? item.fileName : undefined)
    if (signed) return NextResponse.redirect(signed, { status: 302, headers: { 'Cache-Control': 'private, no-store' } })

    const data = await readPrivateFile(key)
    return new NextResponse(new Uint8Array(data), {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${encodeURIComponent(item.fileName)}"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch {
    return new NextResponse('Fichier manquant', { status: 404 })
  }
}
