export const inputCls =
  'mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500'
export const btnPrimary = 'bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-indigo-700'
export const btnSecondary = 'border border-slate-200 bg-white text-slate-700 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-slate-50'
export const card = 'rounded-2xl border border-slate-200 bg-white p-5'

export function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block text-sm text-slate-700 ${className}`}>
      {label}
      {children}
      {hint && <span className="block text-xs text-slate-400 mt-1">{hint}</span>}
    </label>
  )
}

export function Saved({ show, text = 'Enregistré.' }: { show: boolean; text?: string }) {
  if (!show) return null
  return <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 text-sm mb-4">{text}</div>
}
