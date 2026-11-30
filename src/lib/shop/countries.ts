// Zones de livraison. FR = France métropolitaine (Corse incluse) + Monaco ; EU = Europe.
export const COUNTRIES: { code: string; name: string; zone: 'FR' | 'EU' }[] = [
  { code: 'FR', name: 'France métropolitaine', zone: 'FR' },
  { code: 'MC', name: 'Monaco', zone: 'FR' },
  { code: 'BE', name: 'Belgique', zone: 'EU' },
  { code: 'LU', name: 'Luxembourg', zone: 'EU' },
  { code: 'DE', name: 'Allemagne', zone: 'EU' },
  { code: 'CH', name: 'Suisse', zone: 'EU' },
  { code: 'ES', name: 'Espagne', zone: 'EU' },
  { code: 'IT', name: 'Italie', zone: 'EU' },
  { code: 'NL', name: 'Pays-Bas', zone: 'EU' },
  { code: 'PT', name: 'Portugal', zone: 'EU' },
  { code: 'AT', name: 'Autriche', zone: 'EU' },
  { code: 'IE', name: 'Irlande', zone: 'EU' },
  { code: 'DK', name: 'Danemark', zone: 'EU' },
  { code: 'SE', name: 'Suède', zone: 'EU' },
  { code: 'FI', name: 'Finlande', zone: 'EU' },
  { code: 'PL', name: 'Pologne', zone: 'EU' },
  { code: 'CZ', name: 'Tchéquie', zone: 'EU' },
  { code: 'GR', name: 'Grèce', zone: 'EU' },
]

export function countryZone(code: string): 'FR' | 'EU' | null {
  return COUNTRIES.find((c) => c.code === code)?.zone ?? null
}

export function countryName(code: string): string {
  return COUNTRIES.find((c) => c.code === code)?.name ?? code
}
