import { NextRequest, NextResponse } from 'next/server'
import { extname } from 'path'
import { getSession } from '@/lib/session'
import { savePrivateFile, QUOTE_EXTENSIONS, MAX_QUOTE_FILE } from '@/lib/shop/storage'
import { analyzeStl } from '@/lib/shop/stl'

/**
 * Dépôt d'un fichier pour un devis : enregistré dans le stockage privé,
 * analysé s'il s'agit d'un STL. Le devis est créé ensuite par l'action createQuote.
 */
export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session.userId) return NextResponse.json({ error: 'Connectez-vous pour déposer un fichier.' }, { status: 401 })

  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Aucun fichier reçu.' }, { status: 400 })

  const ext = extname(file.name).toLowerCase()
  if (!QUOTE_EXTENSIONS.includes(ext))
    return NextResponse.json({ error: `Format non accepté (${QUOTE_EXTENSIONS.join(', ')}).` }, { status: 400 })
  if (file.size > MAX_QUOTE_FILE)
    return NextResponse.json({ error: 'Fichier trop volumineux (60 Mo maximum).' }, { status: 413 })

  const { key, buffer } = await savePrivateFile(file)
  let stats = null
  let analysisError: string | null = null
  if (ext === '.stl') {
    try {
      stats = analyzeStl(buffer)
    } catch (e) {
      analysisError = (e as Error).message
    }
  }
  return NextResponse.json({ key, fileName: file.name, fileSize: file.size, stats, analysisError })
}
