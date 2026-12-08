import { useState } from 'react'
import { Minus } from 'lucide-react'
import type { Product } from '../../types/catalog'
import { ProductArt } from '../../components/ProductArt'
import { formatMoney } from '../../utils/format'
import { cn } from '../../utils/cn'

const tones = [
  'bg-[#fff0f6] shadow-[0_4px_0_#f3d3e2]',
  'bg-[#fff7d6] shadow-[0_4px_0_#e7d49b]',
  'bg-[#e6f8ee] shadow-[0_4px_0_#b5dfca]',
] as const

interface ProductCardProps {
  product: Product
  quantity?: number
  onAdd?: () => void
  onRemove?: () => void
  disabled?: boolean
  compact?: boolean
}

export function ProductCard({
  product,
  quantity = 0,
  onAdd,
  onRemove,
  disabled,
  compact = false,
}: ProductCardProps) {
  const tone = tones[product.position % tones.length] ?? tones[0]
  const isDisabled = disabled || !product.available
  /** Changes on every tap so the artwork replays its pop animation. */
  const [taps, setTaps] = useState(0)

  const handleAdd = () => {
    if (isDisabled) return
    setTaps((value) => value + 1)
    onAdd?.()
  }

  const handleRemove = () => {
    if (quantity <= 0) return
    onRemove?.()
  }

  return (
    <div
      className={cn(
        'group relative flex transition-transform duration-150',
        compact ? 'min-h-26 sm:min-h-32' : 'min-h-28 sm:min-h-44',
        !isDisabled && 'hover:-translate-y-0.5',
      )}
    >
      <button
        type="button"
        onClick={handleAdd}
        disabled={isDisabled}
        aria-label={`Agregar ${product.name}, ${formatMoney(product.price)}`}
        className={cn(
          'relative flex w-full flex-col items-center justify-center gap-1 rounded-3xl border-2 border-white p-2 text-center transition-[transform,box-shadow] duration-150 active:translate-y-1 active:shadow-none sm:gap-1.5 sm:p-3',
          tone,
          isDisabled && 'opacity-45 grayscale-[0.35]',
        )}
      >
        {quantity > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid min-w-10 place-items-center rounded-full border-2 border-white bg-berry px-2 py-0.5 text-lg font-black text-white shadow">
            ×{quantity}
          </span>
        )}
        {!product.available && (
          <span className="absolute left-1/2 top-2 -translate-x-1/2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-black text-ink-soft">
            No hay
          </span>
        )}

        {/* Re-keying the wrapper restarts the CSS animation on every tap. */}
        <span
          key={taps}
          className={cn(
            'inline-flex transition-transform duration-200',
            taps > 0 && 'animate-pop',
            !isDisabled && 'group-hover:-rotate-3 group-active:scale-90',
          )}
        >
          <ProductArt art={product.art} size={compact ? 'md' : 'lg'} className="max-sm:size-14" />
        </span>

        <span className="line-clamp-2 text-xs font-extrabold leading-tight text-ink sm:text-sm">
          {product.name}
        </span>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-sm font-black text-berry">
          {formatMoney(product.price)}
        </span>
      </button>

      {quantity > 0 && onRemove && (
        <button
          type="button"
          onClick={handleRemove}
          aria-label={`Quitar uno de ${product.name}`}
          className="absolute left-1 top-1 z-10 grid size-11 place-items-center rounded-full border-2 border-white bg-[#ffd7d7] text-[#8a2f2f] shadow-[0_3px_0_#e8a0a0] transition-[transform,box-shadow,background-color] duration-150 hover:bg-[#ffe2e2] active:translate-y-0.5 active:shadow-none"
        >
          <Minus size={20} strokeWidth={3} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
