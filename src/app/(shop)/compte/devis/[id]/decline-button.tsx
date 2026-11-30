'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { respondToQuote } from '../../../devis/actions'

export function DeclineButton({ quoteId, label }: { quoteId: string; label: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!confirm(`${label} ?`)) return
        start(async () => {
          await respondToQuote(quoteId, 'DECLINE')
          router.refresh()
        })
      }}
      className="px-5 py-2.5 rounded-xl font-semibold border border-slate-200 text-slate-600 hover:bg-white hover:text-red-600"
    >
      {label}
    </button>
  )
}
