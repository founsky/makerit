// Types, valeurs par défaut et fonctions pures des réglages : importable côté client (pas de Prisma).
export interface MaterialPricing {
  name: string
  density: number // g/cm³
  pricePerKg: number // € / kg de filament
  colors: string // liste séparée par des virgules
  active: boolean
}

/** Imprimante 3D de l'atelier, proposée au choix sur le devis impression 3D. */
export interface PrintMachine {
  id: string // identifiant stable (slug)
  brand: string // Elegoo, Bambu Lab, Prusa…
  model: string
  buildX: number // volume d'impression (mm)
  buildY: number
  buildZ: number
  materials: string // matières compatibles, séparées par des virgules ; vide = toutes
  multicolor: boolean // AMS, CANVAS… : impression multicolore possible
  note: string // précision affichée au client
  active: boolean
}

/** Usinage CNC : devis établi à la main, sans estimation automatique. */
export interface CncSettings {
  enabled: boolean
  machineName: string
  travelX: number // course utile (mm) ; 0 = pas encore connue
  travelY: number
  travelZ: number
  materials: string // liste séparée par des virgules
  fileTypes: string // extensions acceptées, ex. ".step, .stp, .dxf"
  note: string // délai, conditions affichés au client
}

export const PRINT_SERVICE = 'PRINT3D'
export const CNC_SERVICE = 'CNC'
export type QuoteService = typeof PRINT_SERVICE | typeof CNC_SERVICE
export const SERVICE_LABELS: Record<string, string> = { PRINT3D: 'Impression 3D', CNC: 'Usinage CNC' }

export interface ShopSettings {
  shopName: string
  tagline: string
  legalName: string
  siret: string
  address: string
  contactEmail: string
  vatNote: string
  bankDetails: string // texte affiché pour le paiement par virement
  transferEnabled: boolean
  packagingGrams: number // poids de l'emballage ajouté à chaque colis
  // Paramètres du calcul de devis
  machineHourly: number // € / heure d'impression (usure, électricité)
  setupFee: number // € par fichier (préparation, découpe)
  marginMultiplier: number // coefficient appliqué au coût matière + machine
  minQuote: number // montant minimum d'un devis (€)
  wallMm: number // épaisseur cumulée parois + dessus/dessous
  buildX: number
  buildY: number
  buildZ: number
  quoteValidityDays: number
  materials: MaterialPricing[]
  machines: PrintMachine[]
  cnc: CncSettings
}

export const DEFAULT_SETTINGS: ShopSettings = {
  shopName: 'MakerIt',
  tagline: 'Impressions 3D conçues et fabriquées en France',
  legalName: '',
  siret: '',
  address: '',
  contactEmail: '',
  vatNote: 'TVA non applicable, art. 293 B du CGI',
  bankDetails: 'Titulaire : …\nIBAN : FR76 …\nBIC : …',
  transferEnabled: true,
  packagingGrams: 120,
  machineHourly: 1.2,
  setupFee: 2,
  marginMultiplier: 2,
  minQuote: 8,
  wallMm: 1.2,
  // Elegoo Centauri Carbon 2
  buildX: 256,
  buildY: 256,
  buildZ: 256,
  quoteValidityDays: 30,
  materials: [
    { name: 'PLA', density: 1.24, pricePerKg: 20, colors: 'Noir, Blanc, Gris, Rouge, Orange, Bleu, Vert, Jaune', active: true },
    { name: 'PETG', density: 1.27, pricePerKg: 22, colors: 'Noir, Blanc, Transparent', active: true },
    { name: 'ABS', density: 1.04, pricePerKg: 22, colors: 'Noir, Blanc', active: true },
    { name: 'ASA', density: 1.07, pricePerKg: 28, colors: 'Noir, Blanc', active: true },
    { name: 'TPU', density: 1.21, pricePerKg: 32, colors: 'Noir', active: true },
    { name: 'PLA-CF', density: 1.3, pricePerKg: 35, colors: 'Noir', active: false },
  ],
  machines: [
    {
      id: 'elegoo-centauri-carbon-2',
      brand: 'Elegoo',
      model: 'Centauri Carbon 2 Combo',
      buildX: 256,
      buildY: 256,
      buildZ: 256,
      materials: '',
      multicolor: true,
      note: 'Enceinte fermée, système multicolore CANVAS.',
      active: true,
    },
    {
      id: 'bambu-lab-p1s',
      brand: 'Bambu Lab',
      model: 'P1S',
      buildX: 256,
      buildY: 256,
      buildZ: 256,
      materials: '',
      multicolor: true,
      note: 'Enceinte fermée, AMS multicolore.',
      active: false,
    },
    {
      id: 'bambu-lab-a1',
      brand: 'Bambu Lab',
      model: 'A1',
      buildX: 256,
      buildY: 256,
      buildZ: 256,
      materials: 'PLA, PETG, TPU',
      multicolor: true,
      note: 'Machine ouverte, AMS lite.',
      active: false,
    },
  ],
  cnc: {
    enabled: true,
    machineName: 'CNC de l’atelier',
    travelX: 0,
    travelY: 0,
    travelZ: 0,
    materials: 'Bois massif, Contreplaqué, MDF, Acrylique (PMMA), Aluminium',
    fileTypes: '.step, .stp, .dxf, .svg, .stl, .3mf',
    note: 'Chaque pièce est étudiée à la main : vous recevez un devis ferme sous 48 h ouvrées.',
  },
}

export function activeMaterials(s: ShopSettings) {
  return s.materials.filter((m) => m.active)
}

export function activeMachines(s: ShopSettings) {
  return s.machines.filter((m) => m.active)
}

export function machineLabel(m: Pick<PrintMachine, 'brand' | 'model'>) {
  return `${m.brand} ${m.model}`.trim()
}

/** Matières actives compatibles avec une machine (toutes si la machine n'en restreint aucune). */
export function machineMaterials(s: Pick<ShopSettings, 'materials'>, m: Pick<PrintMachine, 'materials'> | null | undefined) {
  const active = s.materials.filter((x) => x.active)
  const allowed = splitList(m?.materials).map((x) => x.toLowerCase())
  if (!allowed.length) return active
  const filtered = active.filter((x) => allowed.includes(x.name.toLowerCase()))
  return filtered.length ? filtered : active
}

/** Réglages de calcul avec le volume de la machine choisie (alerte « plus grande que le plateau »). */
export function withMachineBuild<T extends Pick<ShopSettings, 'buildX' | 'buildY' | 'buildZ'>>(s: T, m: PrintMachine | null | undefined): T {
  return m ? { ...s, buildX: m.buildX, buildY: m.buildY, buildZ: m.buildZ } : s
}

export function cncExtensions(s: Pick<ShopSettings, 'cnc'>) {
  return splitList(s.cnc.fileTypes)
    .map((x) => (x.startsWith('.') ? x : `.${x}`).toLowerCase())
    .filter((x) => /^\.[a-z0-9]{1,6}$/.test(x))
}

export function slugId(s: string) {
  return (
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'machine'
  )
}

export function splitList(s: string | null | undefined): string[] {
  return (s ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)
}
