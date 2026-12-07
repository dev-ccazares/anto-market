import type { ProductArt as ProductArtType } from '../types/catalog'
import { cn } from '../utils/cn'

interface ProductArtProps {
  art: ProductArtType
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const sizeClasses = {
  xs: 'size-7 text-2xl',
  sm: 'size-10 text-3xl',
  md: 'size-16 text-5xl',
  lg: 'size-24 text-6xl',
  xl: 'size-32 text-7xl',
} as const

export function ProductArt({ art, size = 'md', className }: ProductArtProps) {
  if (art.kind === 'cupcake') {
    return (
      <svg
        viewBox="0 0 80 80"
        aria-hidden="true"
        className={cn(sizeClasses[size], 'shrink-0 drop-shadow-[0_3px_2px_rgba(87,54,78,0.12)]', className)}
      >
        <path d="M19 45 L26 73 H54 L61 45Z" fill="#e9ae79" />
        <path d="M29 49 L33 69 M40 49 V69 M51 49 L47 69" stroke="#b87951" strokeWidth="3" />
        <path
          d="M15 45 Q7 35 24 30 Q15 20 35 16 Q30 7 43 5 Q58 12 53 22 Q73 24 62 35 Q76 43 63 48 H18Z"
          fill={art.color}
        />
        <circle cx="43" cy="8" r="5" fill="#e84b65" />
        <path d="M25 35 Q40 40 55 33" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="3" />
      </svg>
    )
  }

  return (
    <span aria-hidden="true" className={cn(sizeClasses[size], 'inline-flex shrink-0 items-center justify-center leading-none', className)}>
      {art.emoji}
    </span>
  )
}
