'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { currentUser } from '@/lib/shop/auth'
import { getSettings, splitList, activeMachines, machineLabel, machineMaterials, withMachineBuild, cncExtensions, CNC_SERVICE, PRINT_SERVICE, type QuoteService } from '@/lib/shop/settings'
import { readPrivateFile } from '@/lib/shop/storage'
import { analyzeStl, type MeshStats } from '@/lib/shop/stl'
import { estimateLine, quoteTotal, QUALITIES, INFILLS } from '@/lib/shop/pricing'
import { nextNumber } from '@/lib/shop/numbering'

export interface QuoteFileInput {
  key: string
  fileName: string
  fileSize: number
  material: string
  color: string
  quality: string
  infill: number
  quantity: number
}

export interface QuoteOptions {
  service: QuoteService
  /** Impression 3D : id de la machine choisie, vide = au choix de l'atelier */
  machineId?: string | null
}

export async function createQuote(
  files: QuoteFileInput[],
  note: string,
  opts: QuoteOptions = { service: PRINT_SERVICE },
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const user = await currentUser()
  if (!user) return { ok: false, error: 'Veuillez vous connecter.' }
  if (!files.length) return { ok: false, error: 'Ajoutez au moins un fichier.' }
  if (files.length > 20) return { ok: false, error: '20 fichiers maximum par devis.' }

  const settings = await getSettings()
  if (opts.service === CNC_SERVICE) return createCncQuote(user.id, files, note, settings)

  const machine = activeMachines(settings).find((m) => m.id === opts.machineId) ?? null
  const calc = withMachineBuild(settings, machine)
  const materials = machineMaterials(settings, machine)
  if (!materials.length) return { ok: false, error: 'Aucune matière disponible pour le moment.' }

  const items = []
  for (const f of files) {
    if (!/^[0-9a-f-]{36}\.[a-z0-9]+$/.test(f.key)) return { ok: false, error: 'Fichier invalide.' }
    const material = materials.find((m) => m.name === f.material) ?? materials[0]
    const colors = splitList(material.colors)
    const color = colors.includes(f.color) ? f.color : colors[0] ?? null
    const quality = f.quality in QUALITIES ? f.quality : 'STANDARD'
    const infill = INFILLS.includes(f.infill) ? f.infill : 20
    const quantity = Math.min(500, Math.max(1, Math.floor(f.quantity) || 1))

    // Réanalyse côté serveur : on ne fait pas confiance aux chiffres du navigateur.
    let stats: MeshStats | null = null
    if (f.key.endsWith('.stl')) {
      try {
        stats = analyzeStl(await readPrivateFile(f.key))
      } catch {
        stats = null
      }
    }
    const est = stats ? estimateLine(stats, { material: material.name, quality, infill, quantity }, calc) : null
    items.push({
      fileName: f.fileName.slice(0, 200),
      filePath: f.key,
      fileSize: f.fileSize,
      volumeCm3: stats?.volumeCm3,
      areaCm2: stats?.areaCm2,
      sizeX: stats?.sizeX,
      sizeY: stats?.sizeY,
      sizeZ: stats?.sizeZ,
      triangles: stats?.triangles,
      material: material.name,
      color,
      quality,
      infill,
      quantity,
      estimateGrams: est?.grams,
      estimateMinutes: est ? Math.round(est.minutes) : null,
      estimateCents: est?.totalCents,
      warning: est?.warning ?? (stats ? null : 'Estimation manuelle (format non analysé automatiquement).'),
    })
  }

  const allEstimated = items.every((i) => i.estimateCents != null)
  const number = await nextNumber('DEV')
  const quote = await prisma.quote.create({
    data: {
      number,
      userId: user.id,
      service: PRINT_SERVICE,
      machine: machine ? machineLabel(machine) : null,
      customerNote: note.trim().slice(0, 4000) || null,
      estimateCents: allEstimated ? quoteTotal(items.map((i) => i.estimateCents!), settings) : null,
      items: { create: items },
    },
  })
  revalidatePath('/admin')
  return { ok: true, id: quote.id }
}

/** Usinage CNC : pas d'estimation, le devis est établi à la main à partir des fichiers et de la description. */
async function createCncQuote(
  userId: string,
  files: QuoteFileInput[],
  note: string,
  settings: Awaited<ReturnType<typeof getSettings>>,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!settings.cnc.enabled) return { ok: false, error: 'L’usinage CNC n’est pas proposé pour le moment.' }
  const description = note.trim()
  if (description.length < 10)
    return { ok: false, error: 'Décrivez la pièce (matière, épaisseur, dimensions, tolérances) pour que je puisse la chiffrer.' }
  const materials = splitList(settings.cnc.materials)
  const exts = cncExtensions(settings)

  const items = []
  for (const f of files) {
    if (!/^[0-9a-f-]{36}\.[a-z0-9]+$/.test(f.key)) return { ok: false, error: 'Fichier invalide.' }
    const ext = f.key.slice(f.key.lastIndexOf('.'))
    if (exts.length && !exts.includes(ext)) return { ok: false, error: `Format non accepté pour la CNC (${exts.join(', ')}).` }
    let stats: MeshStats | null = null
    if (ext === '.stl') {
      try {
        stats = analyzeStl(await readPrivateFile(f.key))
      } catch {
        stats = null
      }
    }
    items.push({
      fileName: f.fileName.slice(0, 200),
      filePath: f.key,
      fileSize: f.fileSize,
      volumeCm3: stats?.volumeCm3,
      areaCm2: stats?.areaCm2,
      sizeX: stats?.sizeX,
      sizeY: stats?.sizeY,
      sizeZ: stats?.sizeZ,
      triangles: stats?.triangles,
      material: materials.includes(f.material) ? f.material : (materials[0] ?? 'À définir'),
      color: null,
      quality: 'STANDARD',
      infill: 100,
      quantity: Math.min(500, Math.max(1, Math.floor(f.quantity) || 1)),
      warning: 'Usinage CNC : chiffrage manuel.',
    })
  }

  const number = await nextNumber('DEV')
  const quote = await prisma.quote.create({
    data: {
      number,
      userId,
      service: CNC_SERVICE,
      machine: settings.cnc.machineName || null,
      customerNote: description.slice(0, 4000),
      items: { create: items },
    },
  })
  revalidatePath('/admin')
  return { ok: true, id: quote.id }
}

export async function respondToQuote(quoteId: string, decision: 'DECLINE'): Promise<{ ok: boolean }> {
  const user = await currentUser()
  if (!user) return { ok: false }
  const quote = await prisma.quote.findFirst({ where: { id: quoteId, userId: user.id } })
  if (!quote || !['PENDING', 'QUOTED'].includes(quote.status)) return { ok: false }
  if (decision === 'DECLINE') {
    await prisma.quote.update({ where: { id: quoteId }, data: { status: quote.status === 'PENDING' ? 'CANCELLED' : 'DECLINED' } })
  }
  revalidatePath(`/compte/devis/${quoteId}`)
  return { ok: true }
}
