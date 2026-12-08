import { Heart, PartyPopper } from 'lucide-react'
import type { Order } from '../../types/orders'
import { OrderStatusBadge } from '../orders/OrderStatusBadge'
import { OrderTiles } from '../orders/OrderTiles'
import { formatDate, formatMoney } from '../../utils/format'

export function CustomerOrders({ orders }: { orders: Order[] }) {
  if (orders.length === 0) {
    return (
      <p className="rounded-2xl bg-cream px-3 py-4 text-center text-sm font-bold text-ink-soft">
        Aún no has pedido nada. ¡Elige tus delicias favoritas!
      </p>
    )
  }

  return (
    <ul className="space-y-2">
      {orders.slice(0, 12).map((order) => (
        <li key={order.id} className="rounded-2xl border-2 border-white bg-cream p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <OrderStatusBadge status={order.status} />
            <span className="text-xs font-bold text-ink-soft">{formatDate(order.createdAt)}</span>
            <span className="text-lg font-black text-berry">{formatMoney(order.total)}</span>
          </div>
          <OrderTiles order={order} />
          {order.status === 'pending_confirmation' && (
            <p className="mt-2 text-center text-xs font-black text-[#8a4a1f]">
              Guardado en tu celular. Se enviará al reconectar.
            </p>
          )}
          {order.status === 'ready' && (
            <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-sm font-black text-[#236d48]">
              <PartyPopper size={18} aria-hidden="true" /> ¡Tu pedido está listo!
            </p>
          )}
          {order.status === 'delivered' && (
            <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-sm font-black text-[#236d48]">
              ¡Gracias por tu compra! <Heart size={16} className="text-rose" aria-hidden="true" />
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}
