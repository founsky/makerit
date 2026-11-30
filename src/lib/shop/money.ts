export function formatCents(cents: number): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100)
}

/** "12,50" ou "12.5" → 1250. Renvoie null si invalide. */
export function parseEuros(input: FormDataEntryValue | string | null | undefined): number | null {
  if (input == null) return null
  const s = String(input).trim().replace(/\s|€/g, '').replace(',', '.')
  if (s === '') return null
  const n = Number(s)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.round(n * 100)
}

export function centsToInput(cents: number | null | undefined): string {
  if (cents == null) return ''
  return (cents / 100).toFixed(2).replace('.', ',')
}

export function formatGrams(g: number): string {
  return g >= 1000
    ? `${(g / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg`
    : `${Math.round(g)} g`
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`
}
