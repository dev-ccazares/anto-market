import { ProductArt } from './ProductArt'
import { cn } from '../utils/cn'

export function BrandMark({ size = 'md', className }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const artSize = size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md'
  return (
    <div
      className={cn(
        'grid place-items-center rounded-full bg-white/80 shadow-[0_6px_0_#eed8d0]',
        size === 'sm' && 'size-14',
        size === 'md' && 'size-20',
        size === 'lg' && 'size-28',
        className,
      )}
    >
      <ProductArt art={{ kind: 'cupcake', color: '#f48eaa' }} size={artSize} />
    </div>
  )
}

export function BrandTitle({ compact = false }: { compact?: boolean }) {
  return (
    <div className="text-center">
      <h1
        className={cn(
          'text-balance font-black tracking-tight text-berry drop-shadow-[0_2px_0_#fff]',
          compact ? 'text-2xl sm:text-3xl' : 'text-5xl sm:text-7xl',
        )}
      >
        Anto Market
      </h1>
      <p
        className={cn(
          'mt-1 font-extrabold text-ink-soft',
          compact ? 'text-sm sm:text-base' : 'text-lg sm:text-2xl',
        )}
      >
        ¡Pequeñas manos, grandes sabores!
      </p>
    </div>
  )
}
