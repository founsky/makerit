// Correspondance nom de couleur (tel que saisi dans les réglages ou sur un produit) → teinte d'aperçu 3D.
// Les noms sont comparés sans casse ni accents ; un nom inconnu prend la couleur par défaut.

export interface FilamentLook {
  hex: string
  /** 1 = opaque ; < 1 pour les filaments translucides */
  opacity: number
  /** 0 = plastique ; > 0 pour les filaments soie / métallisés */
  metalness: number
  roughness: number
}

export const DEFAULT_FILAMENT_HEX = '#8b93a7'

const PLASTIC = { opacity: 1, metalness: 0, roughness: 0.48 }
const SILK = { opacity: 1, metalness: 0.55, roughness: 0.3 }

const TABLE: Record<string, Partial<FilamentLook> & { hex: string }> = {
  noir: { hex: '#1f2125', roughness: 0.42 },
  black: { hex: '#1f2125', roughness: 0.42 },
  blanc: { hex: '#e4e4df' },
  white: { hex: '#e4e4df' },
  gris: { hex: '#8a8f98' },
  'gris clair': { hex: '#c3c7cd' },
  'gris fonce': { hex: '#4b4f56' },
  anthracite: { hex: '#3a3d42' },
  grey: { hex: '#8a8f98' },
  gray: { hex: '#8a8f98' },
  rouge: { hex: '#c8202b' },
  red: { hex: '#c8202b' },
  bordeaux: { hex: '#6d1a24' },
  orange: { hex: '#f26a1b' },
  jaune: { hex: '#f5c518' },
  yellow: { hex: '#f5c518' },
  vert: { hex: '#2e9d4c' },
  green: { hex: '#2e9d4c' },
  'vert fonce': { hex: '#1f5a33' },
  kaki: { hex: '#6b6b3d' },
  bleu: { hex: '#1e5bc6' },
  blue: { hex: '#1e5bc6' },
  'bleu clair': { hex: '#5aa9e6' },
  'bleu marine': { hex: '#1b2a4a' },
  marine: { hex: '#1b2a4a' },
  cyan: { hex: '#1fb3c9' },
  violet: { hex: '#6a3fb5' },
  purple: { hex: '#6a3fb5' },
  rose: { hex: '#f07ab0' },
  pink: { hex: '#f07ab0' },
  marron: { hex: '#6b4426' },
  brun: { hex: '#6b4426' },
  beige: { hex: '#d8c6a3' },
  bois: { hex: '#b08457', roughness: 0.7 },
  ivoire: { hex: '#eee8d5' },
  transparent: { hex: '#dfe9f0', opacity: 0.45, roughness: 0.15 },
  translucide: { hex: '#dfe9f0', opacity: 0.55, roughness: 0.2 },
  naturel: { hex: '#e9e4d4', opacity: 0.8, roughness: 0.35 },
  argent: { hex: '#c0c4ca', ...SILK },
  silver: { hex: '#c0c4ca', ...SILK },
  or: { hex: '#d4a63c', ...SILK },
  dore: { hex: '#d4a63c', ...SILK },
  gold: { hex: '#d4a63c', ...SILK },
  cuivre: { hex: '#b8693d', ...SILK },
  bronze: { hex: '#9c6b3a', ...SILK },
}

function normalize(name: string) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9#]+/g, ' ')
    .trim()
}

/**
 * Aspect d'un filament à partir de son nom. Accepte aussi un hex direct (« #ff8800 »).
 * Pour un nom composé (« Orange & noir », « PLA Soie Or »), on cherche le nom complet,
 * puis le premier mot connu.
 */
export function filamentLook(name: string | null | undefined): FilamentLook {
  const raw = (name ?? '').trim()
  if (/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(raw)) return { hex: raw, ...PLASTIC }
  const n = normalize(raw)
  const silk = /\b(soie|silk|metal\w*)\b/.test(n)
  let hit = TABLE[n]
  if (!hit) {
    const words = n.split(' ')
    // Paires de mots d'abord (« bleu marine »), puis mots seuls.
    for (let i = 0; i < words.length - 1 && !hit; i++) hit = TABLE[`${words[i]} ${words[i + 1]}`]
    for (const w of words) {
      if (hit) break
      hit = TABLE[w]
    }
  }
  const look = { ...PLASTIC, ...(hit ?? { hex: DEFAULT_FILAMENT_HEX }) }
  return silk && look.metalness === 0 ? { ...look, ...SILK, hex: look.hex } : look
}

export function colorHex(name: string | null | undefined): string {
  return filamentLook(name).hex
}
