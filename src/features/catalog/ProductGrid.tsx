import type { Product } from '../../types/catalog'
import { ProductCard } from './ProductCard'
import { cn } from '../../utils/cn'

interface ProductGridProps {
  products: Product[]
  quantities?: Record<string, number>
  onAdd?: (productId: string) => void
  onRemove?: (productId: string) => void
  disabled?: boolean
  className?: string
  compact?: boolean
}

export function ProductGrid({
  products,
  quantities = {},
  onAdd,
  onRemove,
  disabled,
  className,
  compact,
}: ProductGridProps) {
  return (
    <div className={cn('grid grid-cols-2 gap-2 min-[420px]:grid-cols-3 sm:gap-3', className)}>
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          quantity={quantities[product.id] ?? 0}
          onAdd={onAdd ? () => onAdd(product.id) : undefined}
          onRemove={onRemove ? () => onRemove(product.id) : undefined}
          disabled={disabled}
          compact={compact}
        />
      ))}
    </div>
  )
}
