import Link from 'next/link'
import { requireAdmin } from '@/lib/shop/auth'
import { prisma } from '@/lib/prisma'
import { AdminNav } from './nav'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Administration', robots: { index: false } }

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  const [pendingQuotes, toShip] = await Promise.all([
    prisma.quote.count({ where: { status: 'PENDING' } }),
    prisma.order.count({ where: { status: { in: ['PAID', 'PRINTING'] } } }),
  ])

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <aside className="md:w-56 md:min-h-screen bg-white border-b md:border-b-0 md:border-r border-slate-200 md:sticky md:top-0 md:h-screen">
        <div className="p-4 md:p-5 flex md:block items-center justify-between gap-4">
          <Link href="/admin" className="font-bold text-slate-900">Administration</Link>
          <Link href="/" className="text-xs text-slate-500 hover:text-indigo-600 md:block md:mt-1">← Voir la boutique</Link>
        </div>
        <AdminNav counts={{ quotes: pendingQuotes, orders: toShip }} />
      </aside>
      <main className="flex-1 min-w-0 p-4 sm:p-8">{children}</main>
    </div>
  )
}
