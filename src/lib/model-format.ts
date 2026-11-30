/** Formats de maillage que la visionneuse 3D sait afficher. Module sans three.js : importable côté serveur. */
export type ModelFormat = 'stl' | '3mf'

/**
 * Déduit le format d'un chemin ou d'une URL d'après son extension (insensible à la casse,
 * query string et fragment ignorés). Renvoie null si l'extension n'est pas reconnue
 * (par exemple une URL `blob:` : l'appelant doit alors préciser le format).
 */
export function modelFormatOf(path: string | null | undefined): ModelFormat | null {
  if (!path) return null
  const clean = path.split(/[?#]/)[0].toLowerCase()
  if (clean.endsWith('.stl')) return 'stl'
  if (clean.endsWith('.3mf')) return '3mf'
  return null
}
