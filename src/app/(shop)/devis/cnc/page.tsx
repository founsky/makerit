import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { currentUser } from '@/lib/shop/auth'
import { getSettings, splitList, cncExtensions } from '@/lib/shop/settings'
import { CncForm } from './cnc-form'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Usinage CNC sur devis',
  description: 'Envoyez vos plans (STEP, DXF, SVG…) pour la découpe et le fraisage CNC de vos pièces en bois, acrylique ou aluminium.',
  alternates: { canonical: '/devis/cnc' },
}

export default async function CncQuotePage() {
  const [user, s] = await Promise.all([currentUser(), getSettings()])
  if (!s.cnc.enabled) notFound()
  const c = s.cnc
  const exts = cncExtensions(s)
  const travel = c.travelX && c.travelY ? `${c.travelX} × ${c.travelY}${c.travelZ ? ` × ${c.travelZ}` : ''} mm` : null

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <Link href="/devis" className="text-sm text-slate-500 hover:text-indigo-600">← Devis</Link>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">Usinage CNC de votre pièce</h1>
      <p className="text-slate-500 mt-2 max-w-2xl">
        Déposez vos plans, indiquez matière et quantité, et décrivez la pièce. {c.note}
      </p>
      <dl className="mt-6 grid gap-3 sm:grid-cols-3 text-sm">
        <div className="rounded-xl bg-slate-50 p-3">
          <dt className="text-slate-500">Machine</dt>
          <dd className="font-medium text-slate-900">{c.machineName}</dd>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <dt className="text-slate-500">Zone de travail</dt>
          <dd className="font-medium text-slate-900">{travel ?? 'À préciser : indiquez vos dimensions'}</dd>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <dt className="text-slate-500">Formats</dt>
          <dd className="font-medium text-slate-900">{exts.map((e) => e.slice(1).toUpperCase()).join(', ')}</dd>
        </div>
      </dl>

      {user ? (
        <CncForm materials={splitList(c.materials)} extensions={exts} plate={c.travelX && c.travelY ? [c.travelX, c.travelY] : null} />
      ) : (
        <div className="mt-8 rounded-2xl border border-slate-200 p-8 text-center">
          <p className="text-slate-700">Connectez-vous ou créez un compte pour déposer vos plans et suivre votre devis.</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/login?next=/devis/cnc" className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-indigo-700">Se connecter</Link>
            <Link href="/register?next=/devis/cnc" className="border border-slate-200 px-5 py-2.5 rounded-xl font-semibold text-slate-700 hover:bg-slate-50">Créer un compte</Link>
          </div>
        </div>
      )}
    </div>
  )
}
