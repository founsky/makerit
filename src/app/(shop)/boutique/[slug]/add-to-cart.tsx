'use client'

import { useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { useCart } from '@/components/shop/cart-provider'
import { colorHex } from '@/lib/shop/colors'
import { useSelectedColor } from './selected-color'

export function AddToCart({
  productId,
  colors,
  materials,
  stock,
}: {
  productId: string
  colors: string[]
  materials: string[]
  stock: number | null
}) {
  const { add } = useCart()
  const { color, setColor } = useSelectedColor()
  const [material, setMaterial] = useState(materials[0])
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  const soldOut = stock === 0
  const max = stock ?? 99

  return (
    <div className="mt-6 space-y-5">
      {colors.length > 0 && (
        <fieldset>
          <legend className="text-sm font-medium text-slate-700 mb-2">Couleur</legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-pressed={color === c}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm ${color === c ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium' : 'border-slate-200 text-slate-700 hover:border-slate-400'}`}
              >
                <span className="w-3.5 h-3.5 rounded-full ring-1 ring-black/15" style={{ background: colorHex(c) }} />
                {c}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {materials.length > 1 && (
        <fieldset>
          <legend className="text-sm font-medium text-slate-700 mb-2">Matière</legend>
          <div className="flex flex-wrap gap-2">
            {materials.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMaterial(m)}
                className={`px-3 py-1.5 rounded-lg border text-sm ${material === m ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-medium' : 'border-slate-200 text-slate-700 hover:border-slate-400'}`}
              >
                {m}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex items-center gap-3">
        <label className="text-sm font-medium text-slate-700" htmlFor="qty">Quantité</label>
        <input
          id="qty"
          type="number"
          min={1}
          max={max}
          value={quantity}
          onChange={(e) => setQuantity(Math.min(max, Math.max(1, Number(e.target.value) || 1)))}
          className="w-20 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={soldOut}
          onClick={() => {
            add({ productId, quantity, color, material })
            setAdded(true)
            toast.success('Ajouté au panier')
          }}
          className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:bg-slate-300"
        >
          {soldOut ? 'Épuisé' : 'Ajouter au panier'}
        </button>
        {added && (
          <Link href="/panier" className="px-6 py-3 rounded-xl font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50">
            Voir le panier
          </Link>
        )}
      </div>
    </div>
  )
}
