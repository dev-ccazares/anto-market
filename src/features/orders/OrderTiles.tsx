import type { Order } from '../../types/orders'
import { ProductArt } from '../../components/ProductArt'

export function OrderTiles({ order, large = false }: { order: Order; large?: boolean }) {
  return (
    <div className="flex flex-wrap items-start justify-center gap-2">
      {order.pricedItems.map((item) => (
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
  )
}
