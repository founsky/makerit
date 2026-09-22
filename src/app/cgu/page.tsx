import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Conditions Générales d\'Utilisation',
  description:
    "Conditions générales d'utilisation de la plateforme MakerIt : inscription, obligations des makers et clients, commandes, paiements et responsabilités.",
  alternates: { canonical: '/cgu' },
  robots: { index: true, follow: true },
}

export default function CguPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-100">
        <div className="max-w-3xl mx-auto px-6 py-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-indigo-600 to-violet-600 rounded-lg flex items-center justify-center shadow-sm">
              <span className="text-white font-bold text-sm">M</span>
            </div>
            <span className="text-xl font-bold text-slate-900">MakerIt</span>
          </Link>
          <Link href="/" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
            Retour à l&apos;accueil
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-16">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-4">
          Conditions Générales d&apos;Utilisation
        </h1>
        <p className="text-sm text-slate-500 mb-10">Dernière mise à jour : 22 septembre 2026</p>

        <div className="space-y-8 text-slate-600 leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">1. Objet</h2>
            <p>
              Les présentes conditions générales d&apos;utilisation régissent l&apos;accès et
              l&apos;usage de la plateforme MakerIt, qui met en relation des clients souhaitant
              faire imprimer des modèles 3D et des makers proposant leurs services d&apos;impression.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">2. Inscription</h2>
            <p>
              L&apos;utilisation de MakerIt nécessite la création d&apos;un compte, en tant que
              client ou en tant que maker. Chaque utilisateur s&apos;engage à fournir des
              informations exactes et à jour.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">3. Fonctionnement</h2>
            <p>
              Les clients publient des demandes d&apos;impression accompagnées d&apos;un fichier
              3D. Les makers peuvent y répondre avec une offre. La mise en relation, l&apos;échange
              de messages et le suivi de commande se font directement sur la plateforme.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">4. Paiements</h2>
            <p>
              Les paiements liés aux prestations d&apos;impression sont réalisés via la
              plateforme. MakerIt peut percevoir une commission sur les transactions réalisées
              entre clients et makers.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">5. Responsabilités</h2>
            <p>
              Chaque maker est responsable de la qualité et de la conformité des pièces
              qu&apos;il produit. MakerIt agit en tant qu&apos;intermédiaire et ne saurait être
              tenu responsable des litiges relatifs à l&apos;exécution des prestations.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">6. Contact</h2>
            <p>
              Pour toute question relative aux présentes conditions, vous pouvez nous contacter à{' '}
              <a href="mailto:contact@makerit.fr" className="text-indigo-600 hover:text-indigo-700 font-medium">
                contact@makerit.fr
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}
