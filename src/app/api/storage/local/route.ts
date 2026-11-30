import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { checkUpload, saveLocalFile, publicUrl, storageMode, KEY_RE, type UploadScope } from '@/lib/shop/storage'

/** Mode local (développement) : reçoit le fichier et l'enregistre sur disque sous la clé fournie par /api/storage/sign. */
export async function POST(request: NextRequest) {
  if (storageMode() !== 'local') return NextResponse.json({ error: 'Envoi direct au stockage requis.' }, { status: 404 })
  const session = await getSession()
  if (!session.userId) return NextResponse.json({ error: 'Connectez-vous pour déposer un fichier.' }, { status: 401 })

  const form = await request.formData()
  const file = form.get('file')
  const scope = String(form.get('scope')) as UploadScope
  const key = String(form.get('key') ?? '')
  const kind = form.get('kind') === 'model' ? 'model' : 'image'
  if (!(file instanceof File)) return NextResponse.json({ error: 'Aucun fichier reçu.' }, { status: 400 })
  if (scope !== 'quote' && scope !== 'product') return NextResponse.json({ error: 'Usage inconnu.' }, { status: 400 })
  if (scope === 'product' && session.role !== 'ADMIN') return NextResponse.json({ error: 'Réservé à l’administration.' }, { status: 403 })
  if (!KEY_RE.test(key) || !key.endsWith(file.name.slice(file.name.lastIndexOf('.')).toLowerCase()))
    return NextResponse.json({ error: 'Clé invalide.' }, { status: 400 })
  const invalid = checkUpload(scope, file.name, file.size, kind)
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 })

  await saveLocalFile(scope, key, Buffer.from(await file.arrayBuffer()))
  return NextResponse.json({ key, url: scope === 'product' ? publicUrl(key) : undefined })
}
