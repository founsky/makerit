import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { readPrivateFile, KEY_RE } from '@/lib/shop/storage'
import { analyzeStl } from '@/lib/shop/stl'

/** Analyse d'un fichier de devis déjà envoyé au stockage (STL uniquement) : dimensions, volume, surface. */
export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session.userId) return NextResponse.json({ error: 'Non authentifié.' }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { key?: string } | null
  const key = String(body?.key ?? '')
  if (!KEY_RE.test(key)) return NextResponse.json({ error: 'Fichier invalide.' }, { status: 400 })
  if (!key.endsWith('.stl')) return NextResponse.json({ stats: null, analysisError: null })
  try {
    return NextResponse.json({ stats: analyzeStl(await readPrivateFile(key)), analysisError: null })
  } catch (e) {
    return NextResponse.json({ stats: null, analysisError: (e as Error).message })
  }
}
