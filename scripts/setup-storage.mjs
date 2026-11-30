// Crée (ou met à jour) les buckets Supabase Storage de la boutique.
// Lancer une fois par projet Supabase : npm run storage:setup
// Nécessite NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY (dans .env ou l'environnement).
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'fs'

for (const f of ['.env', '.env.local']) {
  if (!existsSync(f)) continue
  for (const line of readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/)
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2]
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis.')
  process.exit(1)
}
const supabase = createClient(url, key, { auth: { persistSession: false } })

const BUCKETS = [
  // Fichiers de devis : privés, lus via des URL signées après contrôle d'accès
  { id: process.env.SUPABASE_QUOTES_BUCKET || 'quotes', public: false, fileSizeLimit: '60MB' },
  // Photos et modèles 3D des produits : publics
  { id: process.env.SUPABASE_PRODUCTS_BUCKET || 'products', public: true, fileSizeLimit: '60MB' },
]

const { data: existing, error } = await supabase.storage.listBuckets()
if (error) {
  console.error('Connexion à Supabase Storage impossible :', error.message)
  process.exit(1)
}
for (const b of BUCKETS) {
  const opts = { public: b.public, fileSizeLimit: b.fileSizeLimit }
  const has = existing.some((x) => x.id === b.id)
  const res = has ? await supabase.storage.updateBucket(b.id, opts) : await supabase.storage.createBucket(b.id, opts)
  if (res.error) {
    console.error(`Bucket ${b.id} :`, res.error.message)
    process.exitCode = 1
  } else console.log(`Bucket ${b.id} ${has ? 'mis à jour' : 'créé'} (${b.public ? 'public' : 'privé'}, ${b.fileSizeLimit} max)`)
}
