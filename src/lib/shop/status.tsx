export const ORDER_STATUS: Record<string, { label: string; color: string }> = {
  PENDING_PAYMENT: { label: 'En attente de paiement', color: 'bg-amber-100 text-amber-800' },
  PAID: { label: 'Payée', color: 'bg-blue-100 text-blue-800' },
  PRINTING: { label: 'En impression', color: 'bg-violet-100 text-violet-800' },
  SHIPPED: { label: 'Expédiée', color: 'bg-orange-100 text-orange-800' },
  DELIVERED: { label: 'Livrée / remise', color: 'bg-emerald-100 text-emerald-800' },
  CANCELLED: { label: 'Annulée', color: 'bg-slate-200 text-slate-700' },
}

export const QUOTE_STATUS: Record<string, { label: string; color: string }> = {
  PENDING: { label: 'En cours d’étude', color: 'bg-amber-100 text-amber-800' },
  QUOTED: { label: 'Devis envoyé', color: 'bg-blue-100 text-blue-800' },
  ACCEPTED: { label: 'Accepté', color: 'bg-emerald-100 text-emerald-800' },
  DECLINED: { label: 'Refusé', color: 'bg-slate-200 text-slate-700' },
  CANCELLED: { label: 'Annulé', color: 'bg-slate-200 text-slate-700' },
}

export function StatusBadge({ map, status }: { map: Record<string, { label: string; color: string }>; status: string }) {
  const s = map[status] ?? { label: status, color: 'bg-slate-100 text-slate-700' }
  return <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${s.color}`}>{s.label}</span>
}
