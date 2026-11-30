'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { CartLine } from '@/lib/shop/cart'

const STORAGE_KEY = 'makerit-cart-v1'

interface CartContextValue {
  lines: CartLine[]
  ready: boolean
  count: number
  add: (line: CartLine) => void
  setQuantity: (index: number, quantity: number) => void
  remove: (index: number) => void
  clear: () => void
  replace: (lines: CartLine[]) => void
}

const CartContext = createContext<CartContextValue | null>(null)

function sameLine(a: CartLine, b: CartLine) {
  return a.productId === b.productId && a.color === b.color && a.material === b.material
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) setLines(JSON.parse(raw))
    } catch {
      /* stockage indisponible : panier en mémoire */
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
    } catch {
      /* ignore */
    }
  }, [lines, ready])

  const add = useCallback((line: CartLine) => {
    setLines((prev) => {
      const i = prev.findIndex((l) => sameLine(l, line))
      if (i === -1) return [...prev, line]
      const next = [...prev]
      next[i] = { ...next[i], quantity: Math.min(99, next[i].quantity + line.quantity) }
      return next
    })
  }, [])

  const setQuantity = useCallback((index: number, quantity: number) => {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, quantity: Math.min(99, Math.max(1, quantity)) } : l)))
  }, [])

  const remove = useCallback((index: number) => setLines((prev) => prev.filter((_, i) => i !== index)), [])
  const clear = useCallback(() => setLines([]), [])
  const replace = useCallback((l: CartLine[]) => setLines(l), [])

  const value = useMemo(
    () => ({ lines, ready, count: lines.reduce((s, l) => s + l.quantity, 0), add, setQuantity, remove, clear, replace }),
    [lines, ready, add, setQuantity, remove, clear, replace],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart doit être utilisé dans <CartProvider>')
  return ctx
}

export function CartBadge() {
  const { count, ready } = useCart()
  if (!ready || count === 0) return null
  return (
    <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-indigo-600 text-white text-[11px] font-semibold flex items-center justify-center">
      {count}
    </span>
  )
}
