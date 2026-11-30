import { mkdir, writeFile, readFile } from 'fs/promises'
import { join, extname, resolve, sep } from 'path'
import { randomUUID } from 'crypto'

/**
 * Stockage des fichiers.
 * - Publics (photos produits, STL d'aperçu) : public/uploads/products → servis tels quels.
 * - Privés (fichiers déposés pour un devis) : storage/quotes → servis seulement via /api/files après contrôle d'accès.
 * En production sur un hébergement sans disque persistant (Vercel…), remplacer ce module par Supabase Storage.
 */
const PUBLIC_DIR = join(process.cwd(), 'public', 'uploads', 'products')
const PRIVATE_DIR = join(process.cwd(), 'storage', 'quotes')

// Impression 3D : maillages et CAO ; CNC : CAO 3D, plans 2D (DXF, SVG)
export const QUOTE_EXTENSIONS = ['.stl', '.3mf', '.obj', '.step', '.stp', '.dxf', '.svg']
export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif']
export const MAX_QUOTE_FILE = 60 * 1024 * 1024
export const MAX_IMAGE_FILE = 10 * 1024 * 1024

export async function savePublicFile(file: File): Promise<string> {
  const ext = extname(file.name).toLowerCase()
  await mkdir(PUBLIC_DIR, { recursive: true })
  const name = `${randomUUID()}${ext}`
  await writeFile(join(PUBLIC_DIR, name), Buffer.from(await file.arrayBuffer()))
  return `/uploads/products/${name}`
}

/** Enregistre un fichier privé ; renvoie la clé relative et le contenu. */
export async function savePrivateFile(file: File): Promise<{ key: string; buffer: Buffer }> {
  const ext = extname(file.name).toLowerCase()
  await mkdir(PRIVATE_DIR, { recursive: true })
  const key = `${randomUUID()}${ext}`
  const buffer = Buffer.from(await file.arrayBuffer())
  await writeFile(join(PRIVATE_DIR, key), buffer)
  return { key, buffer }
}

export async function readPrivateFile(key: string): Promise<Buffer> {
  const full = resolve(PRIVATE_DIR, key)
  if (!full.startsWith(resolve(PRIVATE_DIR) + sep)) throw new Error('Chemin invalide')
  return readFile(full)
}
