import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getSettings, activeMaterials } from '@/lib/shop/settings'
import { ProductCard } from '@/components/shop/product-card'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [settings, featured] = await Promise.all([
    getSettings(),
    prisma.product.findMany({
      where: { active: true },
      orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
      take: 8,
    }),
  ])
  const materials = activeMaterials(settings).map((m) => m.name)

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900">
        <div className="absolute top-10 left-1/4 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-violet-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
          <h1 className="text-4xl sm:text-6xl font-extrabold text-white tracking-tight max-w-3xl leading-tight">
            Des objets imprimés en 3D,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-violet-300">conçus ici</span>.
          </h1>
          <p className="mt-6 text-lg text-slate-300 max-w-2xl">{settings.tagline}. Choisissez une création du catalogue, ou envoyez votre propre fichier 3D pour recevoir un devis.</p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/boutique" className="bg-white text-slate-900 px-6 py-3 rounded-xl font-semibold hover:bg-indigo-50">
              Voir la boutique
            </Link>
            <Link href="/devis" className="border border-white/30 text-white px-6 py-3 rounded-xl font-semibold hover:bg-white/10">
              Faire imprimer mon fichier
            </Link>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex items-end justify-between mb-8">
          <h2 className="text-2xl font-bold text-slate-900">Créations à la une</h2>
          <Link href="/boutique" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">Tout voir →</Link>
        </div>
        {featured.length === 0 ? (
          <p className="text-slate-500">Le catalogue arrive bientôt.</p>
        ) : (
          <div className="grid gap-6 grid-cols-2 lg:grid-cols-4">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      <section className="bg-slate-50 border-y border-slate-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 grid gap-10 md:grid-cols-2 items-center">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Vous avez déjà un fichier 3D ?</h2>
            <p className="mt-3 text-slate-600">
              Déposez vos fichiers STL, choisissez la matière, la couleur et la quantité : une estimation s’affiche immédiatement.
              Je vérifie ensuite chaque pièce et vous envoie un devis ferme, frais de port compris au moment de la commande.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-slate-600">
              <li>✓ Formats acceptés : STL (estimation instantanée), 3MF, OBJ, STEP</li>
              <li>✓ Matières : {materials.join(', ')}</li>
              <li>✓ Pièces jusqu’à {settings.buildX} × {settings.buildY} × {settings.buildZ} mm</li>
            </ul>
            <Link href="/devis" className="inline-block mt-6 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-indigo-700">
              Demander un devis
            </Link>
          </div>
          <ol className="grid gap-4">
            {[
              ['Déposez vos fichiers', 'Estimation automatique du poids, du temps et du prix.'],
              ['Recevez le devis', 'Prix ferme, délai et conseils d’impression après vérification.'],
              ['Validez et payez', 'Livraison en point relais, à domicile ou retrait en main propre.'],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-4 bg-white rounded-xl border border-slate-200 p-4">
                <span className="w-8 h-8 shrink-0 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center">{i + 1}</span>
                <div>
                  <div className="font-semibold text-slate-900">{t}</div>
                  <div className="text-sm text-slate-500">{d}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  )
}
