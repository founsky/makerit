import type { MeshStats } from './stl'
import type { ShopSettings } from './settings'

export const QUALITIES = {
  DRAFT: { label: 'Brouillon (0,28 mm)', flowCm3PerHour: 22 },
  STANDARD: { label: 'Standard (0,20 mm)', flowCm3PerHour: 14 },
  FINE: { label: 'Fine (0,12 mm)', flowCm3PerHour: 8 },
} as const
export type Quality = keyof typeof QUALITIES

export const INFILLS = [10, 15, 20, 30, 50, 100]

export interface LineEstimate {
  grams: number // par pièce
  minutes: number // par pièce
  unitCents: number
  totalCents: number // quantité × unité + frais de préparation
  warning: string | null
}

/**
 * Estimation d'une ligne de devis à partir du maillage.
 * Matière = coque (surface × épaisseur de paroi) + remplissage du volume intérieur, +5 % supports/purge.
 * Prix = (filament + heures machine) × coefficient, + frais de préparation par fichier.
 */
export function estimateLine(
  mesh: MeshStats,
  opts: { material: string; quality: string; infill: number; quantity: number },
  s: ShopSettings,
): LineEstimate {
  const mat = s.materials.find((m) => m.name === opts.material) ?? s.materials[0]
  const shell = Math.min(mesh.volumeCm3, mesh.areaCm2 * (s.wallMm / 10))
  const inner = Math.max(0, mesh.volumeCm3 - shell)
  const plasticCm3 = (shell + inner * (opts.infill / 100)) * 1.05
  const grams = plasticCm3 * mat.density
  const q = QUALITIES[opts.quality as Quality] ?? QUALITIES.STANDARD
  const minutes = (plasticCm3 / q.flowCm3PerHour) * 60 + 8

  const cost = (grams / 1000) * mat.pricePerKg + (minutes / 60) * s.machineHourly
  const unit = cost * s.marginMultiplier
  const total = unit * opts.quantity + s.setupFee

  return {
    grams,
    minutes,
    unitCents: Math.round(unit * 100),
    totalCents: Math.round(total * 100),
    warning: meshWarning(mesh, s),
  }
}

export function meshWarning(mesh: MeshStats, s: ShopSettings): string | null {
  const dims = [mesh.sizeX, mesh.sizeY, mesh.sizeZ].sort((a, b) => b - a)
  const build = [s.buildX, s.buildY, s.buildZ].sort((a, b) => b - a)
  if (dims[0] < 2) return 'Pièce minuscule : le fichier est peut-être en mètres ou en pouces.'
  if (dims.some((d, i) => d > build[i]))
    return `Plus grande que le plateau (${s.buildX}×${s.buildY}×${s.buildZ} mm) : elle devra être découpée.`
  if (mesh.volumeCm3 < 0.05) return 'Volume quasi nul : le maillage est peut-être ouvert.'
  return null
}

/** Total estimé d'un devis : somme des lignes, avec le minimum de commande. */
export function quoteTotal(lineTotals: number[], s: ShopSettings): number {
  const sum = lineTotals.reduce((a, b) => a + b, 0)
  return Math.max(sum, Math.round(s.minQuote * 100))
}
