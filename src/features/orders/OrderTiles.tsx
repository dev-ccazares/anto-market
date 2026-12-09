import type { Order } from '../../types/orders'
import { useId, useState } from 'react'
import { ProductArt } from '../../components/ProductArt'
import { ChevronDown, ChevronUp } from 'lucide-react'

const COLLAPSED_ITEMS = 3

export function OrderTiles({
  order,
  large = false,
  expandable = true,
}: {
  order: Order
  large?: boolean
  expandable?: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  const hiddenCount = expandable ? order.pricedItems.length - COLLAPSED_ITEMS : 0
  const showMore = hiddenCount > 0
  const items =
    !expandable || expanded ? order.pricedItems : order.pricedItems.slice(0, COLLAPSED_ITEMS)

  return (
    <div>
      <div id={listId} className="flex flex-wrap items-start justify-center gap-2">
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
      </div>
      {showMore && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls={listId}
          className="mx-auto mt-3 flex min-h-11 items-center gap-1.5 rounded-full border-2 border-blush-deep bg-blush px-4 text-xs font-black text-berry shadow-[0_3px_0_var(--color-blush-deep)] transition-[background-color,box-shadow,transform] duration-150 hover:bg-blush-deep/60 active:translate-y-[2px] active:shadow-none focus-visible:outline-berry"
        >
          {expanded ? 'Ver menos' : `Ver ${hiddenCount} más`}
          <span
            className="grid size-5 place-items-center rounded-full bg-white/70"
            aria-hidden="true"
          >
            {expanded ? <ChevronUp size={14} strokeWidth={3} /> : <ChevronDown size={14} strokeWidth={3} />}
          </span>
        </button>
      )}
    </div>
  )
}
