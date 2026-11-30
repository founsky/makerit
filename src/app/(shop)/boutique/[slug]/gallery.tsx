'use client'

import { useState } from 'react'
import ModelViewer from '@/components/model-viewer-loader'
import { useSelectedColor } from './selected-color'

export function Gallery({ images, title, modelPath }: { images: string[]; title: string; modelPath: string | null }) {
  const { color } = useSelectedColor()
  const [active, setActive] = useState<number | '3d'>(images.length ? 0 : modelPath ? '3d' : 0)

  return (
    <div>
      <div className="aspect-square rounded-2xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center">
        {active === '3d' && modelPath ? (
          <ModelViewer filePath={modelPath} heightClass="h-full" color={color} />
        ) : images[active as number] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={images[active as number]} alt={title} className="w-full h-full object-contain p-6" />
        ) : (
          <span className="text-slate-400 text-sm">Pas encore de photo</span>
        )}
      </div>
      {(images.length > 1 || modelPath) && (
        <div className="flex gap-2 mt-3 overflow-x-auto">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              className={`w-16 h-16 shrink-0 rounded-lg border bg-slate-50 overflow-hidden ${active === i ? 'border-indigo-600' : 'border-slate-200'}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="w-full h-full object-contain" />
            </button>
          ))}
          {modelPath && (
            <button
              type="button"
              onClick={() => setActive('3d')}
              className={`w-16 h-16 shrink-0 rounded-lg border text-xs font-semibold ${active === '3d' ? 'border-indigo-600 text-indigo-700' : 'border-slate-200 text-slate-600'}`}
            >
              3D
            </button>
          )}
        </div>
      )}
    </div>
  )
}
