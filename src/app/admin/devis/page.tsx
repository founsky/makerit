import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { formatCents } from '@/lib/shop/money'
import { formatDate } from '@/lib/utils'
import { QUOTE_STATUS, StatusBadge } from '@/lib/shop/status'
import { SERVICE_LABELS } from '@/lib/shop/settings'

export default async function AdminQuotes({ searchParams }: { searchParams: Promise<{ statut?: string; procede?: string }> }) {
  const { statut, procede } = await searchParams
  const service = procede && procede in SERVICE_LABELS ? procede : undefined
  const qs = (o: { statut?: string; procede?: string }) => {
    const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString()
    return `/admin/devis${p ? `?${p}` : ''}`
  }
  const quotes = await prisma.quote.findMany({
    where: { ...(statut ? { status: statut } : {}), ...(service ? { service } : {}) },
    include: { user: true, items: true, order: true },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })
  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-4">Devis</h1>
      <div className="flex flex-wrap gap-2 mb-2 text-sm">
        <Link href={qs({ statut })} className={`px-3 py-1 rounded-full border ${!service ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-200 bg-white'}`}>Tous procédés</Link>
        {Object.entries(SERVICE_LABELS).map(([k, label]) => (
          <Link key={k} href={qs({ statut, procede: k })} className={`px-3 py-1 rounded-full border ${service === k ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-200 bg-white'}`}>{label}</Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 mb-4 text-sm">
        <Link href={qs({ procede: service })} className={`px-3 py-1 rounded-full border ${!statut ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200 bg-white'}`}>Tous</Link>
        {Object.entries(QUOTE_STATUS).map(([k, v]) => (
          <Link key={k} href={qs({ statut: k, procede: service })} className={`px-3 py-1 rounded-full border ${statut === k ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200 bg-white'}`}>{v.label}</Link>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">N°</th>
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 font-medium">Client</th>
              <th className="px-4 py-2 font-medium">Procédé</th>
              <th className="px-4 py-2 font-medium">Fichiers</th>
              <th className="px-4 py-2 font-medium">Statut</th>
              <th className="px-4 py-2 font-medium text-right">Estimation</th>
              <th className="px-4 py-2 font-medium text-right">Prix</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {quotes.map((q) => (
              <tr key={q.id} className="hover:bg-slate-50">
                <td className="px-4 py-2 whitespace-nowrap"><Link href={`/admin/devis/${q.id}`} className="font-medium text-indigo-600 hover:underline">{q.number}</Link></td>
                <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{formatDate(q.createdAt)}</td>
                <td className="px-4 py-2">{q.user.name}</td>
                <td className="px-4 py-2 whitespace-nowrap">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${q.service === 'CNC' ? 'bg-amber-50 text-amber-800' : 'bg-indigo-50 text-indigo-700'}`}>{SERVICE_LABELS[q.service] ?? q.service}</span>
                  {q.machine && <span className="block text-xs text-slate-400 mt-0.5">{q.machine}</span>}
                </td>
                <td className="px-4 py-2 text-slate-500">{q.items.length}</td>
                <td className="px-4 py-2"><StatusBadge map={QUOTE_STATUS} status={q.status} />{q.order && <span className="ml-1 text-xs text-slate-400">→ {q.order.number}</span>}</td>
                <td className="px-4 py-2 text-right text-slate-500">{q.estimateCents != null ? formatCents(q.estimateCents) : '—'}</td>
                <td className="px-4 py-2 text-right font-medium">{q.priceCents != null ? formatCents(q.priceCents) : '—'}</td>
              </tr>
            ))}
            {quotes.length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-slate-500">Aucun devis.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
