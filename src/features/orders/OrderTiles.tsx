import type { Order } from '../../types/orders'
import { useState } from 'react'
import { ProductArt } from '../../components/ProductArt'
import { ChevronDown, ChevronUp } from 'lucide-react'

export function OrderTiles({ order, large = false }: { order: Order; large?: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const maxItems = expanded ? order.pricedItems.length : 3
  const showMore = order.pricedItems.length > 3
  const items = order.pricedItems.slice(0, maxItems)

  return (
    <div className="flex flex-wrap items-start justify-center gap-2">
      {items.map((item) => (
        <div
          key={item.productId}
          className="flex min-w-[92px] flex-col items-center rounded-2xl border-[3px] border-blush-deep bg-white px-2.5 py-2"
        >
          <span className={large ? 'text-5xl font-black leading-none text-berry' : 'text-4xl font-black leading-none text-berry'}>
            {item.quantity}
          </span>
          <ProductArt art={item.art} size={large ? 'lg' : 'md'} />
          <div className="flex max-w-[104px] flex-wrap justify-center gap-0.5">
            {Array.from({ length: item.quantity }, (_, index) => (
              <ProductArt key={index} art={item.art} size="xs" />
            ))}
          </div>
        </div>
      ))}
      {showMore && !expanded && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-2 w-full rounded-xl border-blush-deep/30 bg-white/90 text-berry text-xs font-medium uppercase tracking-wider transition-colors duration-200 focus-visible:outline-berry focus-visible:ring-2 focus-visible:ring-offset-bertaria"
          aria-label="Ver más productos"
        >
          Ver más <ChevronDown size={12} className="inline-block ml-1 opacity-90 transition-transform duration-200" aria-hidden="true" />
        </button>
      )}
      {showMore && expanded && (
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="mt-2 w-full rounded-xl border-blush-deep/30 bg-white/90 text-berry/80 text-xs font-medium uppercase tracking-wider transition-colors duration-200 focus-visible:outline-berry focus-visible:ring-2 focus-visible:ring-offset-bertaria"
          aria-label="Ver menos productos"
        >
          Ver menos <ChevronUp size={12} className="inline-block ml-1 opacity-90 transition-transform duration-200" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
