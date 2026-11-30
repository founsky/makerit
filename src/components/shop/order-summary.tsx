import type { Order, OrderItem } from '@prisma/client'
import { formatCents, formatGrams } from '@/lib/shop/money'
import { countryName } from '@/lib/shop/countries'

export function OrderSummary({ order }: { order: Order & { items: OrderItem[] } }) {
  const pickup = order.shipLine1 === '—'
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="rounded-2xl border border-slate-200 p-5">
        <h2 className="font-semibold text-slate-900 mb-3">Articles</h2>
        <ul className="space-y-2 text-sm">
          {order.items.map((i) => (
            <li key={i.id} className="flex justify-between gap-3">
              <span className="text-slate-700">
                {i.quantity} × {i.label}
                {i.options && <span className="block text-xs text-slate-400">{i.options}</span>}
              </span>
              <span className="whitespace-nowrap">{formatCents(i.unitPriceCents * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="border-t border-slate-100 mt-3 pt-3 space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Sous-total</span><span>{formatCents(order.subtotalCents)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Livraison</span><span>{order.shippingCents ? formatCents(order.shippingCents) : pickup ? 'Gratuite' : 'Offerte'}</span></div>
          <div className="flex justify-between font-bold text-base pt-1"><span>Total</span><span>{formatCents(order.totalCents)}</span></div>
        </div>
      </div>
      <div className="rounded-2xl border border-slate-200 p-5 text-sm space-y-3">
        <div>
          <h2 className="font-semibold text-slate-900 mb-1">Livraison</h2>
          <div className="text-slate-700">{order.shippingLabel}</div>
          <div className="text-xs text-slate-400">Colis de {formatGrams(order.weightGrams)}</div>
          {order.trackingNumber && <div className="mt-1">Suivi : <span className="font-mono">{order.trackingNumber}</span></div>}
        </div>
        <div>
          <h3 className="font-medium text-slate-900 mb-1">{pickup ? 'Contact' : 'Adresse'}</h3>
          <address className="not-italic text-slate-700 leading-relaxed">
            {order.shipName}
            {!pickup && (
              <>
                <br />{order.shipLine1}
                {order.shipLine2 && <><br />{order.shipLine2}</>}
                <br />{order.shipPostalCode} {order.shipCity}
                <br />{countryName(order.shipCountry)}
              </>
            )}
            {order.phone && <><br />{order.phone}</>}
          </address>
        </div>
        {order.customerNote && (
          <div>
            <h3 className="font-medium text-slate-900 mb-1">Note</h3>
            <p className="text-slate-700 whitespace-pre-line">{order.customerNote}</p>
          </div>
        )}
      </div>
    </div>
  )
}
