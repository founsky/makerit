import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'

export async function currentUser() {
  const session = await getSession()
  if (!session.userId) return null
  return { id: session.userId, role: session.role, name: session.name }
}

/** Exige une connexion ; sinon renvoie vers /login puis revient sur `next`. */
export async function requireUser(next: string) {
  const user = await currentUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`)
  return user
}

export async function requireAdmin() {
  const user = await currentUser()
  if (!user) redirect('/login?next=/admin')
  if (user.role !== 'ADMIN') redirect('/')
  return user
}

/** Sûr pour une redirection : uniquement un chemin interne. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return fallback
  return next
}
