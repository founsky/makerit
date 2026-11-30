'use client'

import { useEffect, useRef, useState } from 'react'
import { uploadFile } from '@/lib/upload-client'

interface Item {
  id: string
  name: string
  progress: number
  url?: string
  error?: string
}

/**
 * Champ fichier de l'admin qui envoie directement au stockage (Supabase en production),
 * puis ajoute au formulaire un champ caché `name` par fichier, contenant son URL publique.
 * L'envoi du formulaire est bloqué tant qu'un fichier est en cours d'envoi.
 */
export function DirectUpload({ name, accept, multiple, kind }: { name: string; accept: string; multiple?: boolean; kind: 'image' | 'model' }) {
  const [items, setItems] = useState<Item[]>([])
  const wrapRef = useRef<HTMLDivElement>(null)
  const busy = items.some((i) => !i.url && !i.error)

  useEffect(() => {
    const form = wrapRef.current?.closest('form')
    if (!form) return
    const onSubmit = (e: SubmitEvent) => {
      if (busy) {
        e.preventDefault()
        alert('Patientez : un fichier est encore en cours d’envoi.')
      }
    }
    form.addEventListener('submit', onSubmit)
    return () => form.removeEventListener('submit', onSubmit)
  }, [busy])

  const update = (id: string, patch: Partial<Item>) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)))

  async function onFiles(list: FileList | null) {
    if (!list) return
    const files = Array.from(list)
    if (!multiple) setItems([])
    for (const file of files) {
      const id = crypto.randomUUID()
      setItems((l) => [...l, { id, name: file.name, progress: 0 }])
      try {
        const res = await uploadFile(file, 'product', { kind, onProgress: (p) => update(id, { progress: p }) })
        update(id, { progress: 1, url: res.url })
      } catch (e) {
        update(id, { error: (e as Error).message })
      }
    }
  }

  return (
    <div ref={wrapRef}>
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="mt-1 block text-sm"
        onChange={(e) => {
          onFiles(e.target.files)
          e.target.value = ''
        }}
      />
      {items.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-2">
              <span className="truncate max-w-60 text-slate-700">{i.name}</span>
              {i.error ? (
                <span className="text-red-600">{i.error}</span>
              ) : i.url ? (
                <span className="text-emerald-700">envoyé ✓</span>
              ) : (
                <span className="text-slate-500">{Math.round(i.progress * 100)} %</span>
              )}
              <button type="button" className="text-slate-400 hover:text-red-600" onClick={() => setItems((l) => l.filter((x) => x.id !== i.id))}>
                retirer
              </button>
              {i.url && <input type="hidden" name={name} value={i.url} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
