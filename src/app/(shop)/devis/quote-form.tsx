'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import type { MeshStats } from '@/lib/shop/stl'
import { machineLabel, machineMaterials, withMachineBuild, PRINT_SERVICE, type ShopSettings } from '@/lib/shop/settings-shared'
import { estimateLine, quoteTotal, QUALITIES, INFILLS } from '@/lib/shop/pricing'
import { formatCents, formatGrams, formatMinutes } from '@/lib/shop/money'
import ModelViewer from '@/components/model-viewer-loader'
import { colorHex } from '@/lib/shop/colors'
import { modelFormatOf, type ModelFormat } from '@/lib/model-format'
import { createQuote } from './actions'

type PricingSettings = Pick<
  ShopSettings,
  'materials' | 'machines' | 'machineHourly' | 'setupFee' | 'marginMultiplier' | 'minQuote' | 'wallMm' | 'buildX' | 'buildY' | 'buildZ'
>

interface FileRow {
  id: string
  fileName: string
  fileSize: number
  status: 'uploading' | 'ready' | 'error'
  error?: string
  key?: string
  stats?: MeshStats | null
  material: string
  color: string
  quality: string
  infill: number
  quantity: number
  /** URL locale (blob) du STL pour l'aperçu 3D, sans repasser par le serveur */
  previewUrl?: string
  format?: ModelFormat
  /** 3MF multicolore : l'aperçu garde les couleurs du fichier */
  multicolor?: boolean
  showPreview: boolean
}

const select = 'w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm bg-white'

export function QuoteForm({ settings }: { settings: PricingSettings }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<FileRow[]>([])
  const [note, setNote] = useState('')
  const [drag, setDrag] = useState(false)
  const [submitting, startSubmit] = useTransition()
  // Machine choisie : '' = au choix de l'atelier
  const [machineId, setMachineId] = useState(settings.machines[0]?.id ?? '')
  const machine = settings.machines.find((m) => m.id === machineId) ?? null
  const full = withMachineBuild(settings, machine) as ShopSettings
  const materials = machineMaterials(settings, machine)
  const firstMat = materials[0]
  const plate: [number, number] = [full.buildX, full.buildY]
  const colorsOf = (mat: string) =>
    (settings.materials.find((m) => m.name === mat)?.colors ?? '').split(',').map((c) => c.trim()).filter(Boolean)

  const update = (id: string, patch: Partial<FileRow>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)))

  // Libère les URL locales des aperçus au démontage
  const rowsRef = useRef(rows)
  rowsRef.current = rows
  useEffect(() => () => rowsRef.current.forEach((r) => r.previewUrl && URL.revokeObjectURL(r.previewUrl)), [])

  async function addFiles(list: FileList | null) {
    if (!list) return
    let opened = rowsRef.current.filter((r) => r.showPreview).length
    for (const file of Array.from(list)) {
      const id = crypto.randomUUID()
      const format = modelFormatOf(file.name)
      const isStl = format !== null
      // Au plus 2 aperçus ouverts d'office (chaque aperçu est un contexte WebGL)
      const showPreview = isStl && opened < 2
      if (showPreview) opened++
      const row: FileRow = {
        id,
        fileName: file.name,
        fileSize: file.size,
        status: 'uploading',
        material: firstMat?.name ?? 'PLA',
        color: colorsOf(firstMat?.name ?? '')[0] ?? '',
        quality: 'STANDARD',
        infill: 20,
        quantity: 1,
        previewUrl: isStl ? URL.createObjectURL(file) : undefined,
        format: format ?? undefined,
        showPreview,
      }
      setRows((r) => [...r, row])
      const fd = new FormData()
      fd.append('file', file)
      try {
        const res = await fetch('/api/quote/upload', { method: 'POST', body: fd })
        const data = await res.json()
        if (!res.ok) update(id, { status: 'error', error: data.error ?? 'Échec de l’envoi' })
        else update(id, { status: 'ready', key: data.key, stats: data.stats, error: data.analysisError ?? undefined })
      } catch {
        update(id, { status: 'error', error: 'Échec de l’envoi' })
      }
    }
  }

  const estimates = rows.map((r) =>
    r.status === 'ready' && r.stats ? estimateLine(r.stats, r, full) : null,
  )
  const ready = rows.filter((r) => r.status === 'ready')
  const allEstimated = ready.length > 0 && ready.every((r) => r.stats)
  const total = allEstimated ? quoteTotal(estimates.filter(Boolean).map((e) => e!.totalCents), full) : null

  function submit() {
    startSubmit(async () => {
      const res = await createQuote(
        ready.map((r) => ({
          key: r.key!,
          fileName: r.fileName,
          fileSize: r.fileSize,
          material: r.material,
          color: r.color,
          quality: r.quality,
          infill: r.infill,
          quantity: r.quantity,
        })),
        note,
        { service: PRINT_SERVICE, machineId: machineId || null },
      )
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success('Demande de devis envoyée')
      router.push(`/compte/devis/${res.id}?nouveau=1`)
    })
  }

  function chooseMachine(id: string) {
    setMachineId(id)
    const m = settings.machines.find((x) => x.id === id) ?? null
    const allowed = machineMaterials(settings, m)
    // Les lignes dont la matière n'est pas compatible passent sur la première matière de la machine
    setRows((r) =>
      r.map((x) =>
        allowed.some((a) => a.name === x.material)
          ? x
          : { ...x, material: allowed[0]?.name ?? x.material, color: colorsOf(allowed[0]?.name ?? '')[0] ?? '' },
      ),
    )
  }

  return (
    <div className="mt-8 space-y-6">
      {settings.machines.length > 0 && (
        <fieldset>
          <legend className="text-sm font-medium text-slate-700 mb-2">Machine</legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {settings.machines.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => chooseMachine(m.id)}
                aria-pressed={machineId === m.id}
                className={`text-left rounded-2xl border p-4 transition ${machineId === m.id ? 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-400'}`}
              >
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{m.brand}</div>
                <div className="font-semibold text-slate-900">{m.model}</div>
                <div className="mt-1 text-xs text-slate-500">
                  {m.buildX} × {m.buildY} × {m.buildZ} mm
                  {m.multicolor && <span className="ml-2 rounded-full bg-violet-100 text-violet-700 px-2 py-0.5">Multicolore</span>}
                </div>
                <div className="mt-1 text-xs text-slate-500">{machineMaterials(settings, m).map((x) => x.name).join(', ')}</div>
                {m.note && <div className="mt-1 text-xs text-slate-400">{m.note}</div>}
              </button>
            ))}
            {settings.machines.length > 1 && (
              <button
                type="button"
                onClick={() => chooseMachine('')}
                aria-pressed={machineId === ''}
                className={`text-left rounded-2xl border p-4 transition ${machineId === '' ? 'border-indigo-600 bg-indigo-50/60 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-400'}`}
              >
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Atelier</div>
                <div className="font-semibold text-slate-900">Au choix de l’atelier</div>
                <div className="mt-1 text-xs text-slate-500">Je choisis la machine la mieux adaptée à la pièce.</div>
              </button>
            )}
          </div>
          {machine && <p className="sr-only">Machine choisie : {machineLabel(machine)}</p>}
        </fieldset>
      )}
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
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${drag ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 hover:border-indigo-400 bg-slate-50'}`}
      >
        <svg className="w-10 h-10 mx-auto text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
        <p className="mt-3 font-medium text-slate-800">Glissez vos fichiers ici ou cliquez pour choisir</p>
        <p className="text-sm text-slate-500 mt-1">STL (estimation instantanée), 3MF, OBJ, STEP — 60 Mo max par fichier</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".stl,.3mf,.obj,.step,.stp"
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {rows.length > 0 && (
        <ul className="space-y-3">
          {rows.map((r, i) => {
            const est = estimates[i]
            const s = r.stats
            return (
              <li key={r.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-start gap-3">
                  <span
                    className="mt-1 w-4 h-4 shrink-0 rounded-full ring-1 ring-black/15"
                    style={{ background: colorHex(r.color) }}
                    title={r.color}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-slate-900 truncate">{r.fileName}</div>
                    <div className="text-xs text-slate-500">
                      {r.status === 'uploading' && 'Envoi et analyse…'}
                      {r.status === 'error' && <span className="text-red-600">{r.error}</span>}
                      {r.status === 'ready' && s &&
                        `${s.sizeX.toFixed(0)} × ${s.sizeY.toFixed(0)} × ${s.sizeZ.toFixed(0)} mm · ${s.volumeCm3.toFixed(1)} cm³`}
                      {r.status === 'ready' && !s && (r.error ?? 'Ce format sera estimé à la main.')}
                    </div>
                  </div>
                  {r.previewUrl && (
                    <button
                      type="button"
                      onClick={() => update(r.id, { showPreview: !r.showPreview })}
                      className="text-sm text-indigo-600 hover:underline"
                    >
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
                    <ModelViewer
                      filePath={r.previewUrl}
                      format={r.format}
                      keepFileColors={r.multicolor}
                      onLoad={(info) => info.fileColors.length > 1 && update(r.id, { multicolor: true })}
                      heightClass="h-64 sm:h-80"
                      color={r.color}
                      plate={plate}
                    />
                  </div>
                )}
                {r.status === 'ready' && (
                  <>
                    <div className="grid gap-3 grid-cols-2 sm:grid-cols-5 mt-3">
                      <label className="text-xs text-slate-500">Matière
                        <select
                          className={select}
                          value={r.material}
                          onChange={(e) => update(r.id, { material: e.target.value, color: colorsOf(e.target.value)[0] ?? '' })}
                        >
                          {materials.map((m) => <option key={m.name}>{m.name}</option>)}
                        </select>
                      </label>
                      <label className="text-xs text-slate-500">Couleur
                        <select className={select} value={r.color} onChange={(e) => update(r.id, { color: e.target.value })}>
                          {colorsOf(r.material).map((c) => <option key={c}>{c}</option>)}
                        </select>
                      </label>
                      <label className="text-xs text-slate-500">Qualité
                        <select className={select} value={r.quality} onChange={(e) => update(r.id, { quality: e.target.value })}>
                          {Object.entries(QUALITIES).map(([k, q]) => <option key={k} value={k}>{q.label}</option>)}
                        </select>
                      </label>
                      <label className="text-xs text-slate-500">Remplissage
                        <select className={select} value={r.infill} onChange={(e) => update(r.id, { infill: Number(e.target.value) })}>
                          {INFILLS.map((v) => <option key={v} value={v}>{v} %</option>)}
                        </select>
                      </label>
                      <label className="text-xs text-slate-500">Quantité
                        <input
                          type="number"
                          min={1}
                          max={500}
                          className={select}
                          value={r.quantity}
                          onChange={(e) => update(r.id, { quantity: Math.max(1, Math.min(500, Number(e.target.value) || 1)) })}
                        />
                      </label>
                    </div>
                    {est && (
                      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                        <span className="text-slate-500">≈ {formatGrams(est.grams)} / pièce</span>
                        <span className="text-slate-500">≈ {formatMinutes(est.minutes)} d’impression / pièce</span>
                        <span className="font-semibold text-slate-900 ml-auto">≈ {formatCents(est.totalCents)}</span>
                      </div>
                    )}
                    {est?.warning && <p className="mt-2 text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">{est.warning}</p>}
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {rows.length > 0 && (
        <div className="grid gap-6 md:grid-cols-[1fr_320px]">
          <label className="block text-sm text-slate-700">
            Précisions (usage de la pièce, contraintes, finition, délai souhaité…)
            <textarea rows={5} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <div className="rounded-2xl border border-slate-200 p-5 h-fit space-y-3">
            <div className="flex justify-between items-baseline">
              <span className="text-slate-600 text-sm">Estimation</span>
              <span className="text-2xl font-bold text-slate-900">{total != null ? formatCents(total) : '—'}</span>
            </div>
            <p className="text-xs text-slate-500">
              Indicative, hors frais de port{total != null && total === Math.round(settings.minQuote * 100) ? `, minimum de commande ${formatCents(total)}` : ''}.
              Le prix ferme figure dans le devis que vous recevrez.
            </p>
            <button
              type="button"
              onClick={submit}
              disabled={submitting || ready.length === 0 || rows.some((r) => r.status === 'uploading')}
              className="w-full bg-indigo-600 text-white px-5 py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Envoi…' : 'Demander le devis'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
