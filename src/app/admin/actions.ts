'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { extname } from 'path'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/shop/auth'
import { parseEuros } from '@/lib/shop/money'
import { getSettings, saveSettings, slugId, type ShopSettings, type MaterialPricing, type PrintMachine } from '@/lib/shop/settings'
import { savePublicFile, isProductFileUrl, IMAGE_EXTENSIONS, MAX_IMAGE_FILE } from '@/lib/shop/storage'
import { cancelOrder, markPaid } from '@/lib/shop/orders'
import { productImages } from '@/components/shop/product-card'

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim()
const int = (fd: FormData, k: string, fallback: number) => {
  const n = parseInt(str(fd, k), 10)
  return Number.isFinite(n) ? n : fallback
}
const num = (fd: FormData, k: string, fallback: number) => {
  const n = parseFloat(str(fd, k).replace(',', '.'))
  return Number.isFinite(n) ? n : fallback
}

function slugify(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}

// ───────────── Produits ─────────────

export async function saveProduct(fd: FormData) {
  await requireAdmin()
  const id = str(fd, 'id')
  const title = str(fd, 'title')
  const priceCents = parseEuros(fd.get('price'))
  if (!title || priceCents == null) throw new Error('Titre et prix obligatoires')

  const existing = id ? await prisma.product.findUnique({ where: { id } }) : null
  let images = existing ? productImages(existing.images) : []
  const remove = fd.getAll('removeImage').map(String)
  images = images.filter((i) => !remove.includes(i))
  for (const f of fd.getAll('images')) {
    if (!(f instanceof File) || f.size === 0) continue
    if (!IMAGE_EXTENSIONS.includes(extname(f.name).toLowerCase()) || f.size > MAX_IMAGE_FILE) continue
    images.push(await savePublicFile(f))
  }
  // Fichiers déjà envoyés directement au stockage par le formulaire (DirectUpload)
  for (const u of fd.getAll('uploadedImages').map(String)) if (isProductFileUrl(u, 'image')) images.push(u)
  let modelPath = existing?.modelPath ?? null
  if (fd.get('removeModel')) modelPath = null
  const model = fd.get('model')
  if (model instanceof File && model.size > 0 && extname(model.name).toLowerCase() === '.stl') {
    modelPath = await savePublicFile(model)
  }
  const uploadedModel = String(fd.get('uploadedModel') ?? '')
  if (uploadedModel && isProductFileUrl(uploadedModel, 'model')) modelPath = uploadedModel

  let slug = slugify(str(fd, 'slug') || title) || 'produit'
  const clash = await prisma.product.findFirst({ where: { slug, NOT: id ? { id } : undefined } })
  if (clash) slug = `${slug}-${Date.now().toString(36).slice(-4)}`

  const stockRaw = str(fd, 'stock')
  const data = {
    title,
    slug,
    summary: str(fd, 'summary') || null,
    description: str(fd, 'description') || null,
    category: str(fd, 'category') || null,
    priceCents,
    weightGrams: Math.max(1, int(fd, 'weightGrams', 100)),
    colors: str(fd, 'colors') || null,
    materials: str(fd, 'materials') || null,
    leadTimeDays: Math.max(0, int(fd, 'leadTimeDays', 3)),
    stock: stockRaw === '' ? null : Math.max(0, int(fd, 'stock', 0)),
    active: fd.get('active') === 'on',
    featured: fd.get('featured') === 'on',
    sortOrder: int(fd, 'sortOrder', 0),
    images: JSON.stringify(images),
    modelPath,
  }
  const saved = existing
    ? await prisma.product.update({ where: { id: existing.id }, data })
    : await prisma.product.create({ data })
  revalidatePath('/', 'layout')
  redirect(`/admin/produits/${saved.id}?ok=1`)
}

export async function deleteProduct(fd: FormData) {
  await requireAdmin()
  const id = str(fd, 'id')
  const used = await prisma.orderItem.count({ where: { productId: id } })
  if (used > 0) await prisma.product.update({ where: { id }, data: { active: false } })
  else await prisma.product.delete({ where: { id } })
  revalidatePath('/', 'layout')
  redirect('/admin/produits')
}

// ───────────── Devis ─────────────

export async function sendQuote(fd: FormData) {
  await requireAdmin()
  const settings = await getSettings()
  const id = str(fd, 'id')
  const priceCents = parseEuros(fd.get('price'))
  if (priceCents == null || priceCents <= 0) throw new Error('Prix invalide')
  const validity = int(fd, 'validityDays', settings.quoteValidityDays)
  await prisma.quote.update({
    where: { id },
    data: {
      status: 'QUOTED',
      priceCents,
      weightGrams: Math.max(1, int(fd, 'weightGrams', 100)),
      leadTimeDays: Math.max(0, int(fd, 'leadTimeDays', 3)),
      adminNote: str(fd, 'adminNote') || null,
      quotedAt: new Date(),
      validUntil: new Date(Date.now() + validity * 86400_000),
    },
  })
  revalidatePath(`/admin/devis/${id}`)
  redirect(`/admin/devis/${id}?ok=1`)
}

export async function setQuoteStatus(fd: FormData) {
  await requireAdmin()
  const id = str(fd, 'id')
  const status = str(fd, 'status')
  if (!['PENDING', 'DECLINED', 'CANCELLED'].includes(status)) throw new Error('Statut invalide')
  await prisma.quote.update({ where: { id }, data: { status } })
  revalidatePath(`/admin/devis/${id}`)
}

// ───────────── Commandes ─────────────

export async function updateOrder(fd: FormData) {
  await requireAdmin()
  const id = str(fd, 'id')
  const action = str(fd, 'op')
  if (action === 'paid') await markPaid(id)
  else if (action === 'cancel') await cancelOrder(id)
  else if (action === 'status') {
    const status = str(fd, 'status')
    if (!['PAID', 'PRINTING', 'SHIPPED', 'DELIVERED'].includes(status)) throw new Error('Statut invalide')
    const tracking = str(fd, 'trackingNumber')
    await prisma.order.update({
      where: { id },
      data: {
        status,
        trackingNumber: tracking || null,
        adminNote: str(fd, 'adminNote') || null,
        ...(status === 'SHIPPED' ? { shippedAt: new Date() } : {}),
      },
    })
  }
  revalidatePath(`/admin/commandes/${id}`)
  revalidatePath('/admin')
}

// ───────────── Livraison ─────────────

/** Tranches au format « 500 = 4,49 » (une par ligne) : poids max en grammes = prix en €. */
function parseRates(text: string) {
  const rates: { maxWeightGrams: number; priceCents: number }[] = []
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(\d+)\s*(?:g)?\s*[=:;]\s*([\d.,]+)/)
    if (!m) continue
    const price = parseEuros(m[2])
    if (price != null) rates.push({ maxWeightGrams: parseInt(m[1], 10), priceCents: price })
  }
  return rates.sort((a, b) => a.maxWeightGrams - b.maxWeightGrams)
}

export async function saveShippingMethod(fd: FormData) {
  await requireAdmin()
  const id = str(fd, 'id')
  const data = {
    label: str(fd, 'label'),
    description: str(fd, 'description') || null,
    zone: str(fd, 'zone') === 'EU' ? 'EU' : 'FR',
    pickup: fd.get('pickup') === 'on',
    active: fd.get('active') === 'on',
    freeAboveCents: parseEuros(fd.get('freeAbove')),
    sortOrder: int(fd, 'sortOrder', 0),
  }
  if (!data.label) throw new Error('Nom obligatoire')
  const rates = parseRates(str(fd, 'rates'))
  if (id) {
    await prisma.$transaction([
      prisma.shippingRate.deleteMany({ where: { methodId: id } }),
      prisma.shippingMethod.update({ where: { id }, data: { ...data, rates: { create: rates } } }),
    ])
  } else {
    const code = (slugify(data.label).toUpperCase().replace(/-/g, '_') || 'LIVRAISON') + '_' + Date.now().toString(36).slice(-3).toUpperCase()
    await prisma.shippingMethod.create({ data: { ...data, code, rates: { create: rates } } })
  }
  revalidatePath('/admin/livraison')
  revalidatePath('/livraison')
}

export async function deleteShippingMethod(fd: FormData) {
  await requireAdmin()
  await prisma.shippingMethod.delete({ where: { id: str(fd, 'id') } })
  revalidatePath('/admin/livraison')
}

// ───────────── Réglages ─────────────

export async function saveShopSettings(fd: FormData) {
  await requireAdmin()
  const cur = await getSettings()
  const materials: MaterialPricing[] = []
  const names = fd.getAll('mat_name').map(String)
  names.forEach((name, i) => {
    if (!name.trim()) return
    materials.push({
      name: name.trim(),
      density: parseFloat(String(fd.getAll('mat_density')[i]).replace(',', '.')) || 1.24,
      pricePerKg: parseFloat(String(fd.getAll('mat_price')[i]).replace(',', '.')) || 20,
      colors: String(fd.getAll('mat_colors')[i] ?? '').trim(),
      active: fd.getAll('mat_active').map(String).includes(String(i)),
    })
  })
  const machines: PrintMachine[] = []
  const all = (k: string) => fd.getAll(k).map(String)
  const dim = (k: string, i: number, d: number) => Math.max(1, Math.round(parseFloat(String(all(k)[i] ?? '').replace(',', '.')) || d))
  all('mac_model').forEach((model, i) => {
    const brand = (all('mac_brand')[i] ?? '').trim()
    if (!model.trim() && !brand) return
    let id = all('mac_id')[i] || slugId(`${brand} ${model}`)
    while (machines.some((m) => m.id === id)) id += '-2'
    machines.push({
      id,
      brand,
      model: model.trim(),
      buildX: dim('mac_x', i, 256),
      buildY: dim('mac_y', i, 256),
      buildZ: dim('mac_z', i, 256),
      materials: (all('mac_materials')[i] ?? '').trim(),
      multicolor: all('mac_multicolor').includes(String(i)),
      note: (all('mac_note')[i] ?? '').trim(),
      active: all('mac_active').includes(String(i)),
    })
  })
  const next: ShopSettings = {
    ...cur,
    machines,
    cnc: {
      enabled: fd.get('cncEnabled') === 'on',
      machineName: str(fd, 'cncMachineName') || cur.cnc.machineName,
      travelX: int(fd, 'cncTravelX', cur.cnc.travelX),
      travelY: int(fd, 'cncTravelY', cur.cnc.travelY),
      travelZ: int(fd, 'cncTravelZ', cur.cnc.travelZ),
      materials: str(fd, 'cncMaterials'),
      fileTypes: str(fd, 'cncFileTypes') || cur.cnc.fileTypes,
      note: str(fd, 'cncNote'),
    },
    shopName: str(fd, 'shopName') || cur.shopName,
    tagline: str(fd, 'tagline'),
    legalName: str(fd, 'legalName'),
    siret: str(fd, 'siret'),
    address: str(fd, 'address'),
    contactEmail: str(fd, 'contactEmail'),
    vatNote: str(fd, 'vatNote'),
    bankDetails: str(fd, 'bankDetails'),
    transferEnabled: fd.get('transferEnabled') === 'on',
    packagingGrams: int(fd, 'packagingGrams', cur.packagingGrams),
    machineHourly: num(fd, 'machineHourly', cur.machineHourly),
    setupFee: num(fd, 'setupFee', cur.setupFee),
    marginMultiplier: num(fd, 'marginMultiplier', cur.marginMultiplier),
    minQuote: num(fd, 'minQuote', cur.minQuote),
    wallMm: num(fd, 'wallMm', cur.wallMm),
    buildX: int(fd, 'buildX', cur.buildX),
    buildY: int(fd, 'buildY', cur.buildY),
    buildZ: int(fd, 'buildZ', cur.buildZ),
    quoteValidityDays: int(fd, 'quoteValidityDays', cur.quoteValidityDays),
    materials: materials.length ? materials : cur.materials,
  }
  await saveSettings(next)
  revalidatePath('/', 'layout')
  redirect('/admin/reglages?ok=1')
}
