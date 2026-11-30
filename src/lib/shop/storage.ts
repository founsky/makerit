import { mkdir, writeFile, readFile } from 'fs/promises'
import { join, extname, resolve, sep } from 'path'
import { randomUUID } from 'crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Stockage des fichiers, côté serveur uniquement.
 * - Publics (photos produits, STL d'aperçu) : bucket public `products` / dossier public/uploads/products.
 * - Privés (fichiers déposés pour un devis) : bucket privé `quotes` / dossier storage/quotes,
 *   servis seulement via /api/files après contrôle d'accès.
 *
 * Mode « supabase » dès que NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont définis
 * (obligatoire sur Vercel : le disque n'y est pas persistant). Sinon, mode « local » sur disque (développement).
 * Les fichiers ne transitent pas par le serveur en mode supabase : le navigateur les envoie directement
 * avec une URL d'envoi signée (Vercel limite le corps des requêtes à 4,5 Mo).
 */

export type UploadScope = 'quote' | 'product'
export type StorageMode = 'supabase' | 'local'

// Impression 3D : maillages et CAO ; CNC : CAO 3D, plans 2D (DXF, SVG)
export const QUOTE_EXTENSIONS = ['.stl', '.3mf', '.obj', '.step', '.stp', '.dxf', '.svg']
export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif']
export const PRODUCT_MODEL_EXTENSIONS = ['.stl', '.3mf']
export const MAX_QUOTE_FILE = 60 * 1024 * 1024
export const MAX_IMAGE_FILE = 10 * 1024 * 1024

const PUBLIC_DIR = join(process.cwd(), 'public', 'uploads', 'products')
const PRIVATE_DIR = join(process.cwd(), 'storage', 'quotes')
export const QUOTES_BUCKET = process.env.SUPABASE_QUOTES_BUCKET || 'quotes'
export const PRODUCTS_BUCKET = process.env.SUPABASE_PRODUCTS_BUCKET || 'products'

/** Clé d'un fichier : UUID + extension en minuscules (aucun chemin fourni par le client). */
export const KEY_RE = /^[0-9a-f-]{36}\.[a-z0-9]{1,6}$/

let admin: SupabaseClient | null = null
function supabaseAdmin(): SupabaseClient {
  if (!admin) {
    admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }
  return admin
}

export function storageMode(): StorageMode {
  return process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? 'supabase' : 'local'
}

export function newKey(fileName: string) {
  return `${randomUUID()}${extname(fileName).toLowerCase()}`
}

/** Vérifie nom et taille d'un fichier selon son usage ; renvoie un message d'erreur ou null. */
export function checkUpload(scope: UploadScope, fileName: string, size: number, kind?: 'image' | 'model'): string | null {
  const ext = extname(fileName).toLowerCase()
  if (scope === 'quote') {
    if (!QUOTE_EXTENSIONS.includes(ext)) return `Format non accepté (${QUOTE_EXTENSIONS.join(', ')}).`
    if (size > MAX_QUOTE_FILE) return 'Fichier trop volumineux (60 Mo maximum).'
    return null
  }
  if (kind === 'model') {
    if (!PRODUCT_MODEL_EXTENSIONS.includes(ext)) return `Modèle 3D : ${PRODUCT_MODEL_EXTENSIONS.join(', ')} uniquement.`
    if (size > MAX_QUOTE_FILE) return 'Modèle trop volumineux (60 Mo maximum).'
    return null
  }
  if (!IMAGE_EXTENSIONS.includes(ext)) return `Image : ${IMAGE_EXTENSIONS.join(', ')} uniquement.`
  if (size > MAX_IMAGE_FILE) return 'Image trop lourde (10 Mo maximum).'
  return null
}

/** URL publique d'un fichier produit à partir de sa clé. */
export function publicUrl(key: string) {
  if (storageMode() === 'local') return `/uploads/products/${key}`
  return supabaseAdmin().storage.from(PRODUCTS_BUCKET).getPublicUrl(key).data.publicUrl
}

/** Vrai si l'URL désigne un fichier produit de notre stockage (contrôle des URL renvoyées par le formulaire admin). */
export function isProductFileUrl(url: string, kind: 'image' | 'model') {
  const prefix = publicUrl('')
  if (!url.startsWith(prefix)) return false
  const key = url.slice(prefix.length)
  if (!KEY_RE.test(key)) return false
  const ext = key.slice(key.lastIndexOf('.'))
  return (kind === 'image' ? IMAGE_EXTENSIONS : PRODUCT_MODEL_EXTENSIONS).includes(ext)
}

/**
 * Prépare un envoi direct depuis le navigateur.
 * En mode supabase : URL signée valable 2 h, utilisable une seule fois pour cette clé.
 */
export async function createUploadTarget(scope: UploadScope, fileName: string) {
  const key = newKey(fileName)
  if (storageMode() === 'local') return { mode: 'local' as const, key }
  const bucket = scope === 'quote' ? QUOTES_BUCKET : PRODUCTS_BUCKET
  const { data, error } = await supabaseAdmin().storage.from(bucket).createSignedUploadUrl(key)
  if (error || !data) throw new Error(`Stockage indisponible : ${error?.message ?? 'URL signée manquante'}`)
  return { mode: 'supabase' as const, key, signedUrl: data.signedUrl }
}

/** Mode local : enregistre sur disque un fichier envoyé à /api/storage/local. */
export async function saveLocalFile(scope: UploadScope, key: string, data: Buffer) {
  if (!KEY_RE.test(key)) throw new Error('Clé invalide')
  const dir = scope === 'quote' ? PRIVATE_DIR : PUBLIC_DIR
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, key), data)
}

/** Enregistre un fichier public reçu par le serveur (petits fichiers) ; renvoie son URL. */
export async function savePublicFile(file: File): Promise<string> {
  const key = newKey(file.name)
  const buffer = Buffer.from(await file.arrayBuffer())
  if (storageMode() === 'local') {
    await saveLocalFile('product', key, buffer)
  } else {
    const { error } = await supabaseAdmin()
      .storage.from(PRODUCTS_BUCKET)
      .upload(key, buffer, { contentType: file.type || 'application/octet-stream', cacheControl: '31536000' })
    if (error) throw new Error(`Envoi impossible : ${error.message}`)
  }
  return publicUrl(key)
}

export async function readPrivateFile(key: string): Promise<Buffer> {
  if (!KEY_RE.test(key)) throw new Error('Chemin invalide')
  if (storageMode() === 'supabase') {
    const { data, error } = await supabaseAdmin().storage.from(QUOTES_BUCKET).download(key)
    if (error || !data) throw new Error('Fichier manquant')
    return Buffer.from(await data.arrayBuffer())
  }
  const full = resolve(PRIVATE_DIR, key)
  if (!full.startsWith(resolve(PRIVATE_DIR) + sep)) throw new Error('Chemin invalide')
  return readFile(full)
}

/** Mode supabase : URL de lecture signée (5 min) d'un fichier privé ; null en mode local. */
export async function privateFileUrl(key: string, downloadName?: string): Promise<string | null> {
  if (storageMode() === 'local') return null
  const { data, error } = await supabaseAdmin()
    .storage.from(QUOTES_BUCKET)
    .createSignedUrl(key, 300, downloadName ? { download: downloadName } : undefined)
  if (error || !data) throw new Error('Fichier manquant')
  return data.signedUrl
}
