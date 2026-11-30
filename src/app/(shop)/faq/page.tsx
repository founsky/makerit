import type { Metadata } from 'next'
import Link from 'next/link'
import { getSettings, activeMaterials } from '@/lib/shop/settings'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'FAQ',
  description: 'Questions fréquentes : commander une création, faire imprimer son fichier STL, délais, livraison, paiement.',
  alternates: { canonical: '/faq' },
}

export default async function FaqPage() {
  const s = await getSettings()
  const items = [
    {
      q: 'Comment sont fabriqués les objets ?',
      a: 'Par impression 3D (dépôt de filament), à la commande, couche par couche. Chaque pièce est vérifiée avant l’envoi.',
    },
    {
      q: 'Puis-je faire imprimer mon propre fichier ?',
      a: `Oui : déposez-le sur la page « Impression sur devis ». Un fichier STL donne une estimation immédiate ; les formats 3MF, OBJ et STEP sont estimés à la main. Vous recevez ensuite un devis ferme, à accepter depuis votre compte.`,
    },
    {
      q: 'Quelles matières proposez-vous ?',
      a: `${activeMaterials(s).map((m) => m.name).join(', ')}. Le PLA convient à la plupart des objets de décoration ; le PETG et l’ASA résistent mieux à la chaleur et à l’extérieur ; le TPU est souple.`,
    },
    {
      q: 'Quelle taille maximale ?',
      a: `${s.buildX} × ${s.buildY} × ${s.buildZ} mm en une seule pièce. Au-delà, la pièce peut être découpée et assemblée : précisez-le dans votre demande.`,
    },
    {
      q: 'Comment sont calculés les frais de port ?',
      a: 'Selon le poids total du colis (emballage compris) et le mode choisi : point relais, domicile ou retrait en main propre. Le montant est affiché avant le paiement.',
    },
    {
      q: 'Quels sont les délais ?',
      a: 'Le délai de fabrication est indiqué sur chaque produit ou dans votre devis (souvent 2 à 5 jours ouvrés), puis compte 2 à 5 jours de transport.',
    },
    {
      q: 'Comment payer ?',
      a: 'Par carte bancaire via Stripe (paiement sécurisé, aucune donnée bancaire ne transite par ce site) ou par virement. La fabrication démarre à réception du paiement.',
    },
    {
      q: 'Puis-je retourner un article ?',
      a: 'Oui pour les articles du catalogue, sous 14 jours. Les pièces imprimées d’après votre fichier ou personnalisées ne peuvent pas être retournées, sauf défaut.',
    },
  ]

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-3xl font-bold text-slate-900 mb-8">Questions fréquentes</h1>
      <div className="space-y-7">
        {items.map((i) => (
          <section key={i.q}>
            <h2 className="text-lg font-semibold text-slate-900 mb-1.5">{i.q}</h2>
            <p className="text-slate-600 leading-relaxed">{i.a}</p>
          </section>
        ))}
      </div>
      <p className="mt-12 text-sm text-slate-500">
        Une autre question ?{' '}
        {s.contactEmail ? (
          <a href={`mailto:${s.contactEmail}`} className="text-indigo-600 font-medium">Écrivez-moi</a>
        ) : (
          <Link href="/devis" className="text-indigo-600 font-medium">Décrivez votre projet dans une demande de devis</Link>
        )}
        .
      </p>
    </div>
  )
}
