import type { Metadata } from 'next'
import Link from 'next/link'
import { getSettings, activeMachines, activeMaterials, machineLabel } from '@/lib/shop/settings'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Devis impression 3D et usinage CNC',
  description: 'Faites fabriquer vos pièces : impression 3D (Elegoo, Bambu Lab…) avec estimation immédiate, ou usinage CNC sur devis.',
  alternates: { canonical: '/devis' },
}

export default async function QuoteChooser() {
  const s = await getSettings()
  const machines = activeMachines(s)
  const mats = activeMaterials(s).map((m) => m.name)
  const cnc = s.cnc
  const travel = cnc.travelX && cnc.travelY ? `${cnc.travelX} × ${cnc.travelY}${cnc.travelZ ? ` × ${cnc.travelZ}` : ''} mm` : null

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-3xl font-bold text-slate-900">Faire fabriquer votre pièce</h1>
      <p className="text-slate-500 mt-2 max-w-2xl">
        Choisissez le procédé. Vous déposerez ensuite vos fichiers et suivrez votre devis depuis votre compte.
      </p>

      <div className={`mt-8 grid gap-6 ${cnc.enabled ? 'md:grid-cols-2' : ''}`}>
        <Link
          href="/devis/impression-3d"
          className="group rounded-3xl border border-slate-200 p-6 sm:p-8 hover:border-indigo-400 hover:shadow-lg hover:shadow-indigo-100 transition flex flex-col"
        >
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 20h16M6 20V8h12v12M9 8V4h6v4M9 13h6M9 16h6" />
            </svg>
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900 group-hover:text-indigo-700">Impression 3D</h2>
          <p className="mt-1 text-slate-600 text-sm">Fichiers STL ou 3MF, estimation immédiate, aperçu 3D dans la couleur choisie.</p>
          <ul className="mt-4 space-y-1.5 text-sm text-slate-600 flex-1">
            {machines.map((m) => (
              <li key={m.id} className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-indigo-500" />
                <span>
                  {machineLabel(m)}{' '}
                  <span className="text-slate-400">
                    · {m.buildX} × {m.buildY} × {m.buildZ} mm{m.multicolor ? ' · multicolore' : ''}
                  </span>
                </span>
              </li>
            ))}
            {mats.length > 0 && <li className="text-slate-500">Matières : {mats.join(', ')}</li>}
          </ul>
          <span className="mt-6 inline-flex w-fit bg-indigo-600 text-white px-5 py-2.5 rounded-xl text-sm font-semibold group-hover:bg-indigo-700">
            Devis impression 3D
          </span>
        </Link>

        {cnc.enabled && (
          <Link
            href="/devis/cnc"
            className="group rounded-3xl border border-slate-200 p-6 sm:p-8 hover:border-amber-400 hover:shadow-lg hover:shadow-amber-100 transition flex flex-col"
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v6m-3 0h6l-3 4-3-4zM4 17h16v3H4zM7 17v-2h10v2" />
              </svg>
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900 group-hover:text-amber-700">Usinage CNC</h2>
            <p className="mt-1 text-slate-600 text-sm">Découpe et fraisage à partir de vos plans (STEP, DXF, SVG…). Chiffrage à la main.</p>
            <ul className="mt-4 space-y-1.5 text-sm text-slate-600 flex-1">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>
                  {cnc.machineName} <span className="text-slate-400">· {travel ?? 'zone de travail à préciser'}</span>
                </span>
              </li>
              {cnc.materials && <li className="text-slate-500">Matières : {cnc.materials}</li>}
            </ul>
            <span className="mt-6 inline-flex w-fit bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm font-semibold group-hover:bg-slate-800">
              Devis usinage CNC
            </span>
          </Link>
        )}
      </div>
    </div>
  )
}
