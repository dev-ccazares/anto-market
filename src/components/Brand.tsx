import { ProductArt } from './ProductArt'
import { cn } from '../utils/cn'

export function BrandMark({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const artSize = size === 'sm' ? 'xs' : size === 'lg' ? 'lg' : 'sm'
  return (
    <div
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-white/80 shadow-[0_6px_0_var(--color-shade)]',
        size === 'sm' && 'size-10 sm:size-14',
        size === 'md' && 'size-14 sm:size-20',
        size === 'lg' && 'size-28',
        className,
      )}
    >
      <ProductArt
        art={{ kind: 'icon', name: 'cupcake', color: '#f48eaa' }}
        size={artSize}
        className={cn(size === 'sm' && 'sm:size-10', size === 'md' && 'sm:size-16')}
      />
    </div>
  )
}

export function BrandTitle({ compact = false }: { compact?: boolean }) {
  return (
    <div className="text-center">
      <h1
        className={cn(
          'text-balance font-black leading-none tracking-tight text-berry drop-shadow-[0_2px_0_#fff]',
          compact
            ? 'text-[clamp(1.5rem,5vw,1.875rem)]'
            : 'text-[clamp(2rem,9vw,4.5rem)]',
        )}
      >
        Anto Market
      </h1>
      <p
        className={cn(
          'mt-1 font-extrabold text-ink-soft',
          compact
            ? 'text-[clamp(0.8rem,2.4vw,1rem)]'
            : 'text-[clamp(0.85rem,2.6vw,1.5rem)]',
        )}
      >
        ¡Pequeñas manos, grandes sabores!
      </p>
    </div>
  )
}
