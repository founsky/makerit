import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Politique de confidentialité',
  description:
    "Politique de confidentialité de MakerIt : données personnelles collectées, hébergement, utilisation et droits des utilisateurs conformément au RGPD.",
  alternates: { canonical: '/confidentialite' },
  robots: { index: true, follow: true },
}

export default function ConfidentialitePage() {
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
          Politique de confidentialité
        </h1>
        <p className="text-sm text-slate-500 mb-10">Dernière mise à jour : 22 septembre 2026</p>

        <div className="space-y-8 text-slate-600 leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">1. Données collectées</h2>
            <p>
              Lors de la création de votre compte, MakerIt collecte votre nom, votre adresse
              e-mail, votre rôle (maker ou client) et, le cas échéant, votre ville, votre
              biographie et les caractéristiques de votre matériel d&apos;impression.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">2. Hébergement</h2>
            <p>
              Les données et les fichiers (modèles 3D, images) sont hébergés de façon sécurisée
              via Supabase (base de données PostgreSQL et stockage de fichiers).
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">3. Utilisation des données</h2>
            <p>
              Vos données sont utilisées uniquement pour le fonctionnement du service : mise en
              relation entre clients et makers, gestion des commandes, messagerie et suivi des
              paiements. Elles ne sont jamais vendues à des tiers.
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">4. Vos droits</h2>
            <p>
              Conformément au Règlement Général sur la Protection des Données (RGPD), vous
              disposez d&apos;un droit d&apos;accès, de rectification et de suppression de vos
              données personnelles. Vous pouvez exercer ces droits en nous contactant à{' '}
              <a href="mailto:contact@makerit.fr" className="text-indigo-600 hover:text-indigo-700 font-medium">
                contact@makerit.fr
              </a>
              .
            </p>
          </section>
          <section>
            <h2 className="text-xl font-semibold text-slate-900 mb-2">5. Cookies</h2>
            <p>
              MakerIt utilise un cookie de session strictement nécessaire au fonctionnement de
              l&apos;authentification. Aucun cookie publicitaire ou de tracking tiers
              n&apos;est utilisé.
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}
