// Données initiales : compte admin, modes de livraison, produits de démonstration.
// Lancer : npm run db:seed   (idempotent : ne recrée pas ce qui existe déjà)
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { existsSync, mkdirSync, copyFileSync, readFileSync } from 'fs'
import { join, basename } from 'path'

// Charge .env sans dépendance
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/)
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2]
  }
}

const prisma = new PrismaClient()

// Tarifs indicatifs 2026 (TTC, en centimes) — à vérifier et ajuster dans Admin → Livraison.
const SHIPPING = [
  {
    code: 'RETRAIT', label: 'Retrait en main propre', zone: 'FR', pickup: true, freeAboveCents: null, sortOrder: 0,
    description: 'Gratuit — rendez-vous convenu par message après la commande.',
    rates: [[30000, 0]],
  },
  {
    code: 'MONDIAL_RELAY', label: 'Mondial Relay — Point Relais', zone: 'FR', pickup: false, freeAboveCents: 6000, sortOrder: 1,
    description: 'Livraison en 3 à 5 jours ouvrés dans un point relais proche de chez vous.',
    rates: [[500, 449], [1000, 499], [2000, 649], [5000, 999], [10000, 1499], [20000, 1999]],
  },
  {
    code: 'COLISSIMO', label: 'Colissimo — Domicile', zone: 'FR', pickup: false, freeAboveCents: 9000, sortOrder: 2,
    description: 'Livraison suivie à domicile en 2 à 3 jours ouvrés.',
    rates: [[250, 549], [500, 749], [750, 849], [1000, 929], [2000, 1069], [5000, 1669], [10000, 2430], [30000, 3790]],
  },
  {
    code: 'COLISSIMO_EU', label: 'Colissimo International — Europe', zone: 'EU', pickup: false, freeAboveCents: null, sortOrder: 3,
    description: 'Livraison suivie en 4 à 8 jours ouvrés.',
    rates: [[500, 1640], [1000, 1985], [2000, 2185], [5000, 2765], [10000, 4510], [30000, 9200]],
  },
]

// Produits de démonstration, illustrés par les aperçus des projets voisins s'ils existent.
const PRODUCTS = [
  {
    slug: 'support-casque-honeycomb', title: 'Support de casque Honeycomb', category: 'Gaming',
    summary: 'Support de bureau en S, motif nid d’abeille.',
    description: 'Support de casque à poser sur le bureau. Profil en S avec motif hexagonal ajouré, assise large et stable.\n\nCompatible avec la plupart des casques gaming et audio.',
    priceCents: 2490, weightGrams: 210, colors: 'Noir, Blanc, Orange, Gris', materials: 'PLA, PETG', featured: true,
    image: '../support-casque-honeycomb/apercu.png',
  },
  {
    slug: 'socle-manette-xbox-360', title: 'Socle manette Xbox 360 Honeycomb', category: 'Gaming',
    summary: 'Berceau sur mesure pour manette Xbox 360.',
    description: 'Socle épousant la forme de la manette Xbox 360, motif nid d’abeille. Pose la manette à plat, gâchettes protégées.',
    priceCents: 1490, weightGrams: 120, colors: 'Noir, Blanc, Gris', materials: 'PLA', featured: true,
    image: '../support-manette-xbox360-honeycomb/apercu-face.png',
  },
  {
    slug: 'socle-manette-switch-pro', title: 'Socle manette Switch Pro Honeycomb', category: 'Gaming',
    summary: 'Berceau sur mesure pour manette Switch Pro.',
    description: 'Socle épousant la manette Nintendo Switch Pro, même famille que le socle Xbox 360.',
    priceCents: 1490, weightGrams: 120, colors: 'Noir, Blanc, Gris', materials: 'PLA', featured: true,
    image: '../support-manette-switch-pro-honeycomb/apercu-face.png',
  },
  {
    slug: 'chat-citrouille', title: 'Chat citrouille d’Halloween', category: 'Décoration',
    summary: 'Figurine bicolore pour Halloween.',
    description: 'Petit chat assis coiffé d’une citrouille, imprimé en deux couleurs.',
    priceCents: 1290, weightGrams: 80, colors: 'Orange & noir', materials: 'PLA', featured: false,
    image: '../halloween_3d/chat_citrouille_yeux/apercu_couleurs.png',
  },
]

async function main() {
  // Admin
  const email = process.env.ADMIN_EMAIL
  const password = process.env.ADMIN_PASSWORD
  if (email && password) {
    const exists = await prisma.user.findUnique({ where: { email } })
    if (!exists) {
      await prisma.user.create({
        data: { email, name: 'Administrateur', role: 'ADMIN', passwordHash: bcrypt.hashSync(password, 12) },
      })
      console.log(`Admin créé : ${email}`)
    } else if (exists.role !== 'ADMIN') {
      await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } })
      console.log(`Rôle ADMIN donné à ${email}`)
    }
  } else {
    console.log('ADMIN_EMAIL / ADMIN_PASSWORD absents de .env : aucun admin créé.')
  }

  // Livraison
  for (const m of SHIPPING) {
    if (await prisma.shippingMethod.findUnique({ where: { code: m.code } })) continue
    const { rates, ...data } = m
    await prisma.shippingMethod.create({
      data: { ...data, rates: { create: rates.map(([maxWeightGrams, priceCents]) => ({ maxWeightGrams, priceCents })) } },
    })
    console.log(`Livraison : ${m.label}`)
  }

  // Produits
  const dest = join('public', 'uploads', 'products')
  mkdirSync(dest, { recursive: true })
  let order = 0
  for (const p of PRODUCTS) {
    order++
    if (await prisma.product.findUnique({ where: { slug: p.slug } })) continue
    const { image, ...data } = p
    const images = []
    if (existsSync(image)) {
      const name = `${p.slug}-${basename(image)}`
      copyFileSync(image, join(dest, name))
      images.push(`/uploads/products/${name}`)
    }
    await prisma.product.create({ data: { ...data, images: JSON.stringify(images), sortOrder: order } })
    console.log(`Produit : ${p.title}${images.length ? '' : ' (sans image)'}`)
  }
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())

