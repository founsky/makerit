'use client'

import { useState } from 'react'
import ModelViewer from '@/components/model-viewer-loader'
import type { ModelFormat } from '@/lib/model-format'

/**
 * Petit aperçu 3D (STL ou 3MF) pour les listes de fichiers d'un devis.
 * Si le 3MF embarque plusieurs couleurs (AMS / CANVAS), un bouton « Couleurs du fichier » bascule
 * entre la couleur demandée et les couleurs d'origine.
 */
export function ModelPreview({
  url,
  format,
  color,
  heightClass = 'h-56',
  defaultFileColors,
}: {
  url: string
  format?: ModelFormat
  color?: string | null
  heightClass?: string
  /** Démarre avec les couleurs du fichier ; par défaut, oui seulement pour un fichier multicolore */
  defaultFileColors?: boolean
}) {
  const [fileColors, setFileColors] = useState<string[]>([])
  const [choice, setChoice] = useState<boolean | null>(defaultFileColors ?? null)
  const keep = choice ?? fileColors.length > 1
  // Le bouton n'a de sens que si une couleur est imposée et que le fichier a ses propres couleurs
  const canToggle = !!color && fileColors.length > 0

  return (
    <div className="space-y-1.5">
      <div className={`${heightClass} rounded-xl overflow-hidden bg-slate-50`}>
        <ModelViewer
          filePath={url}
          format={format}
          heightClass={heightClass}
          color={color}
          keepFileColors={keep}
          autoRotate={false}
          onLoad={(info) => setFileColors(info.fileColors)}
        />
      </div>
      {canToggle && (
        // Sous la visionneuse : sur 260 px de large, la barre d'outils occupe déjà le haut de l'aperçu
        <button
          type="button"
          onClick={() => setChoice(!keep)}
          aria-pressed={keep}
          title={keep ? `Afficher la couleur demandée (${color})` : 'Afficher les couleurs d’origine du 3MF'}
          className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium ring-1 transition ${
            keep ? 'bg-indigo-50 text-indigo-700 ring-indigo-200' : 'bg-white text-slate-600 ring-slate-200 hover:text-indigo-700'
          }`}
        >
          <span className="flex -space-x-1">
            {fileColors.slice(0, 5).map((c) => (
              <span key={c} className="w-2.5 h-2.5 rounded-full ring-1 ring-white" style={{ background: c }} />
            ))}
          </span>
          {keep ? 'Couleurs du fichier' : `Couleurs du fichier (${color} affiché)`}
        </button>
      )}
    </div>
  )
}
