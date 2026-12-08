import { Minus, Plus } from 'lucide-react'
import { MAX_QUANTITY_PER_PRODUCT, type Product } from '../types/catalog'
import { ProductArt } from './ProductArt'

interface CartItemRowProps {
  product: Product
  quantity: number
  onRemove: () => void
  onAdd: () => void
}

export function CartItemRow({ product, quantity, onRemove, onAdd }: CartItemRowProps) {
  return (
    <li className="flex items-center gap-1.5 border-b-2 border-dashed border-[#f1dce5] py-0.5">
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-xl"
        onClick={onRemove}
        aria-label={`Quitar ${product.name}`}
      >
        <span className="grid size-7 place-items-center rounded-lg bg-[#ffd7d7] text-[#8a2f2f]">
          <Minus size={14} strokeWidth={3} aria-hidden="true" />
        </span>
      </button>
      <ProductArt art={product.art} size="xs" className="shrink-0" />
      <span className="min-w-0 flex-1 text-sm font-extrabold text-ink">{product.name}</span>
      <span className="text-base font-black text-berry">×{quantity}</span>
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-xl disabled:opacity-50"
        onClick={onAdd}
        disabled={quantity >= MAX_QUANTITY_PER_PRODUCT || !product.available}
        aria-label={`Agregar ${product.name}`}
      >
        <span className="grid size-7 place-items-center rounded-lg bg-mint text-[#236d48]">
          <Plus size={14} strokeWidth={3} aria-hidden="true" />
        </span>
      </button>
    </li>
  )
}
