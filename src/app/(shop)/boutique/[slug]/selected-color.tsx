'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'

// Couleur choisie dans AddToCart, partagée avec la galerie pour teinter l'aperçu 3D.
const Ctx = createContext<{ color: string | undefined; setColor: (c: string) => void } | null>(null)

export function SelectedColorProvider({ initial, children }: { initial: string | undefined; children: ReactNode }) {
  const [color, setColor] = useState(initial)
  return <Ctx.Provider value={{ color, setColor }}>{children}</Ctx.Provider>
}

export function useSelectedColor() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useSelectedColor hors de SelectedColorProvider')
  return ctx
}
