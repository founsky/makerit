import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/session'
import { checkUpload, createUploadTarget, publicUrl, storageMode, type UploadScope } from '@/lib/shop/storage'

/**
 * Prépare l'envoi d'un fichier : renvoie une clé et, en mode supabase, une URL d'envoi signée
 * que le navigateur utilise directement (le fichier ne passe pas par le serveur).
 * - scope « quote » : client connecté (fichiers de devis, bucket privé)
 * - scope « product » : admin (photos et modèles produits, bucket public)
 */
export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session.userId) return NextResponse.json({ error: 'Connectez-vous pour déposer un fichier.' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { scope?: string; fileName?: string; size?: number; kind?: string } | null
  const scope = body?.scope as UploadScope
  if (scope !== 'quote' && scope !== 'product') return NextResponse.json({ error: 'Usage inconnu.' }, { status: 400 })
  if (scope === 'product' && session.role !== 'ADMIN') return NextResponse.json({ error: 'Réservé à l’administration.' }, { status: 403 })
  const fileName = String(body?.fileName ?? '')
  const size = Number(body?.size ?? 0)
  const kind = body?.kind === 'model' ? 'model' : 'image'
  const invalid = checkUpload(scope, fileName, size, kind)
  if (invalid) return NextResponse.json({ error: invalid }, { status: 400 })

  try {
    const target = await createUploadTarget(scope, fileName)
    return NextResponse.json({ ...target, url: scope === 'product' ? publicUrl(target.key) : undefined })
  } catch (e) {
    console.error('storage sign', storageMode(), e)
    return NextResponse.json({ error: 'Stockage indisponible, réessayez dans un instant.' }, { status: 503 })
  }
}
