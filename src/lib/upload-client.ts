'use client'

/**
 * Envoi d'un fichier depuis le navigateur.
 * 1. /api/storage/sign valide le fichier et renvoie une clé (+ URL signée en production).
 * 2. Production : le fichier part directement vers Supabase Storage (pas de limite de 4,5 Mo de Vercel).
 *    Développement : il est posté à /api/storage/local qui l'écrit sur disque.
 */
export interface UploadResult {
  key: string
  /** URL publique (fichiers produits uniquement) */
  url?: string
}

export async function uploadFile(
  file: File,
  scope: 'quote' | 'product',
  opts: { kind?: 'image' | 'model'; onProgress?: (ratio: number) => void } = {},
): Promise<UploadResult> {
  const res = await fetch('/api/storage/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ scope, fileName: file.name, size: file.size, kind: opts.kind }),
  })
  const target = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(target.error ?? 'Échec de l’envoi')

  const body = new FormData()
  let url: string
  let method: 'PUT' | 'POST'
  if (target.mode === 'supabase') {
    // Format attendu par Supabase Storage (identique à supabase-js uploadToSignedUrl)
    body.append('cacheControl', scope === 'product' ? '31536000' : '3600')
    body.append('', file)
    url = target.signedUrl
    method = 'PUT'
  } else {
    body.append('file', file)
    body.append('scope', scope)
    body.append('key', target.key)
    if (opts.kind) body.append('kind', opts.kind)
    url = '/api/storage/local'
    method = 'POST'
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, url)
    if (target.mode === 'supabase') xhr.setRequestHeader('x-upsert', 'false')
    xhr.upload.onprogress = (e) => e.lengthComputable && opts.onProgress?.(e.loaded / e.total)
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve()
      let msg = 'Échec de l’envoi'
      try {
        const j = JSON.parse(xhr.responseText)
        msg = j.error ?? j.message ?? msg
      } catch {}
      reject(new Error(msg))
    }
    xhr.onerror = () => reject(new Error('Connexion interrompue pendant l’envoi'))
    xhr.send(body)
  })
  return { key: target.key, url: target.url }
}

/** Fichier de devis : envoi puis analyse (STL : dimensions, volume) côté serveur. */
export async function uploadQuoteFile(file: File, onProgress?: (ratio: number) => void) {
  const { key } = await uploadFile(file, 'quote', { onProgress })
  const res = await fetch('/api/quote/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ key }),
  })
  const data = await res.json().catch(() => ({}))
  return {
    key,
    stats: (data.stats ?? null) as import('@/lib/shop/stl').MeshStats | null,
    analysisError: (data.analysisError ?? null) as string | null,
  }
}
