'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import ModelViewer from '@/components/model-viewer-loader'
import { CNC_SERVICE } from '@/lib/shop/settings-shared'
import { modelFormatOf, type ModelFormat } from '@/lib/model-format'
import { createQuote } from '../actions'

interface CncRow {
  id: string
  fileName: string
  fileSize: number
  status: 'uploading' | 'ready' | 'error'
  error?: string
  key?: string
  dims?: string
  material: string
  quantity: number
  previewUrl?: string
  format?: ModelFormat
  showPreview: boolean
}

const field = 'w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm bg-white'

export function CncForm({ materials, extensions, plate }: { materials: string[]; extensions: string[]; plate: [number, number] | null }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<CncRow[]>([])
  const [note, setNote] = useState('')
  const [drag, setDrag] = useState(false)
  const [submitting, startSubmit] = useTransition()

  const update = (id: string, patch: Partial<CncRow>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)))
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  useEffect(() => () => rowsRef.current.forEach((r) => r.previewUrl && URL.revokeObjectURL(r.previewUrl)), [])

  async function addFiles(list: FileList | null) {
    if (!list) return
    let opened = rowsRef.current.filter((r) => r.showPreview).length
    for (const file of Array.from(list)) {
      const id = crypto.randomUUID()
      const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
      if (!extensions.includes(ext)) {
        toast.error(`${file.name} : format non accepté (${extensions.join(', ')})`)
        continue
      }
      const format = modelFormatOf(file.name)
      const previewable = format !== null
      const showPreview = previewable && opened < 2
      if (showPreview) opened++
      setRows((r) => [
        ...r,
        {
          id,
          fileName: file.name,
          fileSize: file.size,
          status: 'uploading',
          material: materials[0] ?? '',
          quantity: 1,
          previewUrl: previewable ? URL.createObjectURL(file) : undefined,
          format: format ?? undefined,
          showPreview,
        },
      ])
      const fd = new FormData()
      fd.append('file', file)
      try {
        const res = await fetch('/api/quote/upload', { method: 'POST', body: fd })
        const data = await res.json()
        if (!res.ok) update(id, { status: 'error', error: data.error ?? 'Échec de l’envoi' })
        else
          update(id, {
            status: 'ready',
            key: data.key,
            dims: data.stats ? `${data.stats.sizeX.toFixed(0)} × ${data.stats.sizeY.toFixed(0)} × ${data.stats.sizeZ.toFixed(0)} mm` : undefined,
          })
      } catch {
        update(id, { status: 'error', error: 'Échec de l’envoi' })
      }
    }
  }

  const ready = rows.filter((r) => r.status === 'ready')
  const noteOk = note.trim().length >= 10

  function submit() {
    startSubmit(async () => {
      const res = await createQuote(
        ready.map((r) => ({
          key: r.key!,
          fileName: r.fileName,
          fileSize: r.fileSize,
          material: r.material,
          color: '',
          quality: 'STANDARD',
          infill: 100,
          quantity: r.quantity,
        })),
        note,
        { service: CNC_SERVICE },
      )
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success('Demande de devis CNC envoyée')
      router.push(`/compte/devis/${res.id}?nouveau=1`)
    })
  }

  return (
    <div className="mt-8 space-y-6">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          addFiles(e.dataTransfer.files)
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${drag ? 'border-amber-500 bg-amber-50' : 'border-slate-300 hover:border-amber-400 bg-slate-50'}`}
      >
        <svg className="w-10 h-10 mx-auto text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
        <p className="mt-3 font-medium text-slate-800">Glissez vos plans ici ou cliquez pour choisir</p>
        <p className="text-sm text-slate-500 mt-1">{extensions.map((e) => e.slice(1).toUpperCase()).join(', ')} — 60 Mo max par fichier</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={extensions.join(',')}
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {rows.length > 0 && (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-900 truncate">{r.fileName}</div>
                  <div className="text-xs text-slate-500">
                    {r.status === 'uploading' && 'Envoi…'}
                    {r.status === 'error' && <span className="text-red-600">{r.error}</span>}
                    {r.status === 'ready' && (r.dims ?? `${(r.fileSize / 1024 / 1024).toFixed(1)} Mo`)}
                  </div>
                </div>
                {r.previewUrl && (
                  <button type="button" onClick={() => update(r.id, { showPreview: !r.showPreview })} className="text-sm text-indigo-600 hover:underline">
                    {r.showPreview ? 'Masquer la 3D' : 'Voir en 3D'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (r.previewUrl) URL.revokeObjectURL(r.previewUrl)
                    setRows((x) => x.filter((y) => y.id !== r.id))
                  }}
                  className="text-sm text-slate-400 hover:text-red-600"
                >
                  Retirer
                </button>
              </div>
              {r.previewUrl && r.showPreview && r.status !== 'error' && (
                <div className="mt-3 rounded-xl overflow-hidden border border-slate-100">
                  <ModelViewer filePath={r.previewUrl} format={r.format} heightClass="h-64 sm:h-80" color="#c9a36b" plate={plate} />
                </div>
              )}
              {r.status === 'ready' && (
                <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 mt-3">
                  <label className="text-xs text-slate-500 col-span-2 sm:col-span-3">
                    Matière
                    <select className={field} value={r.material} onChange={(e) => update(r.id, { material: e.target.value })}>
                      {materials.map((m) => <option key={m}>{m}</option>)}
                    </select>
                  </label>
                  <label className="text-xs text-slate-500">
                    Quantité
                    <input
                      type="number"
                      min={1}
                      max={500}
                      className={field}
                      value={r.quantity}
                      onChange={(e) => update(r.id, { quantity: Math.max(1, Math.min(500, Number(e.target.value) || 1)) })}
                    />
                  </label>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {rows.length > 0 && (
        <div className="grid gap-6 md:grid-cols-[1fr_320px]">
          <label className="block text-sm text-slate-700">
            Description de la pièce <span className="text-red-600">*</span>
            <span className="block text-xs text-slate-500">Épaisseur du brut, dimensions, tolérances, finition (ponçage, chanfreins), usage, délai souhaité…</span>
            <textarea rows={6} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <div className="rounded-2xl border border-slate-200 p-5 h-fit space-y-3">
            <div className="flex justify-between items-baseline">
              <span className="text-slate-600 text-sm">Estimation</span>
              <span className="text-lg font-semibold text-slate-900">Sur devis</span>
            </div>
            <p className="text-xs text-slate-500">L’usinage est chiffré à la main d’après vos plans. Vous recevez le prix ferme dans votre compte.</p>
            <button
              type="button"
              onClick={submit}
              disabled={submitting || ready.length === 0 || !noteOk || rows.some((r) => r.status === 'uploading')}
              className="w-full bg-slate-900 text-white px-5 py-3 rounded-xl font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? 'Envoi…' : 'Demander le devis CNC'}
            </button>
            {!noteOk && <p className="text-xs text-amber-700">Ajoutez une courte description de la pièce.</p>}
          </div>
        </div>
      )}
    </div>
  )
}
