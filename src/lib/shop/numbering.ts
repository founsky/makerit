import { prisma } from '@/lib/prisma'

/** Numéro séquentiel par préfixe et par année : CMD-2026-0001, DEV-2026-0001. */
export async function nextNumber(prefix: 'CMD' | 'DEV'): Promise<string> {
  const year = new Date().getFullYear()
  const key = `${prefix}-${year}`
  const row = await prisma.counter.upsert({
    where: { key },
    update: { value: { increment: 1 } },
    create: { key, value: 1 },
  })
  return `${key}-${String(row.value).padStart(4, '0')}`
}
