import type { Metadata } from 'next'
import { getSettings } from '@/lib/shop/settings'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Conditions générales de vente', alternates: { canonical: '/cgv' } }

// Modèle de CGV pour une micro-entreprise vendant des objets imprimés en 3D.
// À relire et adapter à votre situation (ce texte n'est pas un conseil juridique).
export default async function CgvPage() {
  const s = await getSettings()
  const seller = s.legalName || '[Nom du vendeur à compléter]'
  const h2 = 'text-lg font-semibold text-slate-900 mt-8 mb-2'

  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 text-slate-700 leading-relaxed text-[15px]">
      <h1 className="text-3xl font-bold text-slate-900 mb-6">Conditions générales de vente</h1>

      <h2 className={h2}>1. Vendeur</h2>
      <p>
        Le site {s.shopName} est édité par {seller}
        {s.siret ? `, SIRET ${s.siret}` : ''}{s.address ? `, ${s.address}` : ''}.
        {s.contactEmail && <> Contact : {s.contactEmail}.</>} {s.vatNote}.
      </p>

      <h2 className={h2}>2. Produits</h2>
      <p>
        Les objets sont fabriqués par impression 3D, à la commande. De légères variations de teinte, d’aspect de surface (stries de couches) ou de
        dimensions (± 0,3 mm environ) sont inhérentes au procédé et ne constituent pas un défaut. Les photos sont non contractuelles.
      </p>

      <h2 className={h2}>3. Impression sur devis</h2>
      <p>
        Pour une pièce réalisée à partir d’un fichier fourni par le client, l’estimation affichée en ligne est indicative. Seul le devis envoyé
        après vérification engage le vendeur, pendant sa durée de validité. Le client garantit détenir les droits sur le fichier transmis et que
        la pièce ne sert pas un usage illicite ; le vendeur peut refuser toute demande. Le vendeur ne garantit pas l’aptitude d’une pièce
        conçue par le client à un usage technique particulier (charge, chaleur, contact alimentaire…).
      </p>

      <h2 className={h2}>4. Prix et paiement</h2>
      <p>
        Les prix sont indiqués en euros, toutes taxes comprises. Les frais de livraison sont calculés selon le poids du colis et le mode choisi,
        et affichés avant validation. Le paiement s’effectue par carte bancaire (via Stripe) ou par virement ; la fabrication démarre à réception
        du paiement. Une commande par virement non réglée sous 10 jours peut être annulée.
      </p>

      <h2 className={h2}>5. Livraison</h2>
      <p>
        Le délai total comprend le délai de fabrication indiqué et le délai du transporteur. En cas de colis endommagé, émettez des réserves auprès
        du transporteur et contactez-nous sous 48 h avec des photos.
      </p>

      <h2 className={h2}>6. Droit de rétractation</h2>
      <p>
        Pour les articles du catalogue, vous disposez de 14 jours après réception pour vous rétracter (article L221-18 du Code de la consommation),
        les frais de retour restant à votre charge. Conformément à l’article L221-28 3°, ce droit ne s’applique pas aux biens confectionnés selon
        vos spécifications ou nettement personnalisés : pièces imprimées sur devis à partir de votre fichier, personnalisations (nom, pseudo…).
      </p>

      <h2 className={h2}>7. Garanties</h2>
      <p>
        Les produits bénéficient de la garantie légale de conformité (articles L217-3 et suivants du Code de la consommation) et de la garantie
        des vices cachés (articles 1641 et suivants du Code civil).
      </p>

      <h2 className={h2}>8. Données personnelles</h2>
      <p>
        Les données collectées (identité, adresse, fichiers transmis) servent uniquement au traitement des commandes et devis. Les fichiers des
        devis ne sont jamais partagés ni réutilisés. Voir la politique de confidentialité.
      </p>

      <h2 className={h2}>9. Litiges</h2>
      <p>
        Les présentes conditions sont soumises au droit français. En cas de litige, une solution amiable sera recherchée en priorité ; le client
        peut recourir gratuitement à un médiateur de la consommation.
      </p>
    </article>
  )
}
