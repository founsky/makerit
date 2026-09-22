import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'FAQ',
  description:
    "Toutes les réponses à vos questions sur MakerIt : commander une impression 3D, devenir maker, tarifs, délais, fichiers STL acceptés et sécurité des paiements.",
  alternates: { canonical: '/faq' },
}

const faqItems = [
  {
    question: "Qu'est-ce que MakerIt ?",
    answer:
      "MakerIt est une marketplace française qui met en relation des particuliers ou entreprises ayant besoin d'une impression 3D avec des makers équipés d'imprimantes 3D partout en France.",
  },
  {
    question: 'Comment commander une impression 3D ?',
    answer:
      "Créez un compte client, publiez votre demande d'impression avec votre fichier STL, votre matériau et vos préférences, puis choisissez le maker qui vous propose la meilleure offre.",
  },
  {
    question: 'Quels formats de fichiers sont acceptés ?',
    answer:
      "Les modèles 3D sont principalement fournis au format STL, le standard de l'impression 3D. D'autres formats peuvent être discutés directement avec le maker.",
  },
  {
    question: 'Comment devenir maker sur MakerIt ?',
    answer:
      "Inscrivez-vous en tant que maker, renseignez votre matériel (imprimante, matériaux disponibles, volume d'impression maximal) et commencez à recevoir des demandes de clients près de chez vous.",
  },
  {
    question: 'Le paiement est-il sécurisé ?',
    answer:
      "Oui, les paiements entre clients et makers sont gérés via notre plateforme afin de garantir une transaction sécurisée pour les deux parties.",
  },
  {
    question: 'Quels sont les délais moyens de livraison ?',
    answer:
      "Les délais dépendent du maker choisi et de la complexité du modèle, mais la plupart des impressions sont réalisées et expédiées en quelques jours.",
  },
]

export default function FaqPage() {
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
        <h1 className="text-4xl font-extrabold text-slate-900 mb-4">Foire aux questions</h1>
        <p className="text-slate-600 mb-10">
          Retrouvez les réponses aux questions les plus fréquentes sur la commande d&apos;impressions 3D et l&apos;inscription en tant que maker.
        </p>

        <div className="space-y-8">
          {faqItems.map((item) => (
            <section key={item.question}>
              <h2 className="text-xl font-semibold text-slate-900 mb-2">{item.question}</h2>
              <p className="text-slate-600 leading-relaxed">{item.answer}</p>
            </section>
          ))}
        </div>

        <p className="mt-12 text-sm text-slate-500">
          Vous n&apos;avez pas trouvé de réponse ?{' '}
          <a href="mailto:contact@makerit.fr" className="text-indigo-600 hover:text-indigo-700 font-medium">
            Contactez-nous
          </a>
          .
        </p>
      </main>
    </div>
  )
}
