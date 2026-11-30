import type { Metadata } from 'next'
import Link from 'next/link'
import { currentUser } from '@/lib/shop/auth'
import { getSettings, activeMaterials, activeMachines } from '@/lib/shop/settings'
import { QuoteForm } from '../quote-form'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Impression 3D sur devis',
  description: 'Envoyez votre fichier STL ou 3MF, choisissez la machine (Elegoo, Bambu Lab…), obtenez une estimation immédiate puis un devis ferme.',
  alternates: { canonical: '/devis/impression-3d' },
}

export default async function QuotePage() {
  const [user, settings] = await Promise.all([currentUser(), getSettings()])

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <Link href="/devis" className="text-sm text-slate-500 hover:text-indigo-600">← Devis</Link>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">Impression 3D de votre fichier</h1>
      <p className="text-slate-500 mt-2 max-w-2xl">
        Déposez vos fichiers, réglez matière, couleur et quantité : l’estimation se met à jour en direct. Je vérifie chaque pièce
        (orientation, supports, solidité) avant de vous envoyer un devis ferme. Les frais de port sont calculés à la commande.
      </p>

      {user ? (
        <QuoteForm
          settings={{
            materials: activeMaterials(settings),
            machines: activeMachines(settings),
            machineHourly: settings.machineHourly,
            setupFee: settings.setupFee,
            marginMultiplier: settings.marginMultiplier,
            minQuote: settings.minQuote,
            wallMm: settings.wallMm,
            buildX: settings.buildX,
            buildY: settings.buildY,
            buildZ: settings.buildZ,
          }}
        />
      ) : (
        <div className="mt-8 rounded-2xl border border-slate-200 p-8 text-center">
          <p className="text-slate-700">Connectez-vous ou créez un compte pour déposer vos fichiers et suivre votre devis.</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/login?next=/devis/impression-3d" className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-indigo-700">Se connecter</Link>
            <Link href="/register?next=/devis/impression-3d" className="border border-slate-200 px-5 py-2.5 rounded-xl font-semibold text-slate-700 hover:bg-slate-50">Créer un compte</Link>
          </div>
        </div>
      )}
    </div>
  )
}
