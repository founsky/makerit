import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { formatCents } from '@/lib/shop/money'
import { formatDate } from '@/lib/utils'
import { ORDER_STATUS, StatusBadge } from '@/lib/shop/status'

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  const { statut } = await searchParams
  const orders = await prisma.order.findMany({
    where: statut ? { status: statut } : undefined,
    include: { user: true, items: true },
    orderBy: { createdAt: 'desc' },
    take: 300,
  })
  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-bold text-slate-900 mb-4">Commandes</h1>
      <div className="flex flex-wrap gap-2 mb-4 text-sm">
        <Link href="/admin/commandes" className={`px-3 py-1 rounded-full border ${!statut ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200 bg-white'}`}>Toutes</Link>
        {Object.entries(ORDER_STATUS).map(([k, v]) => (
          <Link key={k} href={`/admin/commandes?statut=${k}`} className={`px-3 py-1 rounded-full border ${statut === k ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-200 bg-white'}`}>{v.label}</Link>
        ))}
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">N°</th>
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 font-medium">Client</th>
              <th className="px-4 py-2 font-medium">Livraison</th>
              <th className="px-4 py-2 font-medium">Paiement</th>
              <th className="px-4 py-2 font-medium">Statut</th>
              <th className="px-4 py-2 font-medium text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50">
                <td className="px-4 py-2"><Link href={`/admin/commandes/${o.id}`} className="font-medium text-indigo-600 hover:underline">{o.number}</Link></td>
                <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{formatDate(o.createdAt)}</td>
                <td className="px-4 py-2">{o.user.name}</td>
                <td className="px-4 py-2 text-slate-500">{o.shippingLabel}</td>
                <td className="px-4 py-2 text-slate-500">{o.paymentMethod === 'STRIPE' ? 'Carte' : 'Virement'}</td>
                <td className="px-4 py-2"><StatusBadge map={ORDER_STATUS} status={o.status} /></td>
                <td className="px-4 py-2 text-right font-medium">{formatCents(o.totalCents)}</td>
              </tr>
            ))}
            {orders.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">Aucune commande.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  )
}
