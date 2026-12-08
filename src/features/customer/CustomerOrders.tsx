import { useState } from 'react'
import { ChevronLeft, ChevronRight, Heart, PartyPopper } from 'lucide-react'
import { Button } from '../../components/Button'
import type { Order } from '../../types/orders'
import { OrderStatusBadge } from '../orders/OrderStatusBadge'
import { OrderTiles } from '../orders/OrderTiles'
import { formatDate, formatMoney } from '../../utils/format'
import { getOrderHistoryPage } from './orderHistory'

export function CustomerOrders({ orders }: { orders: Order[] }) {
  const [requestedPage, setRequestedPage] = useState(0)
  const { orders: visibleOrders, pageIndex, pageCount } = getOrderHistoryPage(orders, requestedPage)

  if (orders.length === 0) {
    return (
      <p className="rounded-2xl bg-cream px-3 py-4 text-center text-sm font-bold text-ink-soft">
        Aún no has pedido nada. ¡Elige tus delicias favoritas!
      </p>
    )
  }

  return (
    <>
      <ul className="space-y-2">
      {visibleOrders.map((order) => (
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
      {pageCount > 1 && (
        <nav
          aria-label="Historial de pedidos"
          className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2"
        >
          <Button
            variant="soft"
            size="sm"
            onClick={() => setRequestedPage(pageIndex - 1)}
            disabled={pageIndex === 0}
            aria-label="Ver pedidos más recientes"
            icon={<ChevronLeft size={16} />}
          >
            <span className="text-xs">Recientes</span>
          </Button>
          <p role="status" aria-live="polite" aria-atomic="true" className="text-xs font-black text-ink-soft">
            <span className="sr-only">Página </span>{pageIndex + 1} de {pageCount}
          </p>
          <Button
            variant="soft"
            size="sm"
            onClick={() => setRequestedPage(pageIndex + 1)}
            disabled={pageIndex === pageCount - 1}
            aria-label="Ver pedidos más antiguos"
            icon={<ChevronRight size={16} />}
          >
            <span className="text-xs">Antiguos</span>
          </Button>
        </nav>
      )}
    </>
  )
}
