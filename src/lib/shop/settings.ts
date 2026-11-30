import { prisma } from '@/lib/prisma'
import { DEFAULT_SETTINGS, type ShopSettings } from './settings-shared'

export * from './settings-shared'

const KEY = 'shop'

export async function getSettings(): Promise<ShopSettings> {
  const row = await prisma.setting.findUnique({ where: { key: KEY } })
  if (!row) return DEFAULT_SETTINGS
  try {
    const saved = JSON.parse(row.value) as Partial<ShopSettings>
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      machines: saved.machines ?? DEFAULT_SETTINGS.machines,
      cnc: { ...DEFAULT_SETTINGS.cnc, ...(saved.cnc ?? {}) },
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export async function saveSettings(s: ShopSettings) {
  const value = JSON.stringify(s)
  await prisma.setting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } })
}
