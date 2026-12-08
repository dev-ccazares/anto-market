import type { ProductArt as ProductArtType, ProductIconName } from '../types/catalog'
import { cn } from '../utils/cn'
import { ProductIcon } from './ProductIcon'

interface ProductArtProps {
  art: ProductArtType
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}

const sizeClasses = {
  xs: 'size-7',
  sm: 'size-10',
  md: 'size-16',
  lg: 'size-24',
  xl: 'size-32',
} as const

const emojiSizeClasses = {
  xs: 'size-7 text-2xl',
  sm: 'size-10 text-3xl',
  md: 'size-16 text-5xl',
  lg: 'size-24 text-6xl',
  xl: 'size-32 text-7xl',
} as const

/**
 * Old databases and saved orders may still carry an emoji, so map it to the
 * matching drawing instead of rendering a different picture than the menu.
 */
const legacyEmojiIcons: Record<string, ProductIconName> = {
  '🍪': 'cookie',
  '🍰': 'cake',
  '🥚': 'eggs',
  '🍊': 'orange-juice',
  '🍚🍳': 'rice-egg',
  '🍦': 'ice-cream',
  '🍕': 'pizza',
  '🥪': 'sandwich',
  '🥛': 'milk',
}

type NormalizedArt =
  | { kind: 'icon'; name: ProductIconName; color?: string }
  | { kind: 'emoji'; emoji: string }

/** Single place that understands every stored art shape. */
function normalizeArt(art: ProductArtType): NormalizedArt {
  switch (art.kind) {
    case 'icon':
      return { kind: 'icon', name: art.name, color: art.color }
    case 'cupcake':
      return { kind: 'icon', name: 'cupcake', color: art.color }
    case 'emoji': {
      const name = legacyEmojiIcons[art.emoji]
      return name ? { kind: 'icon', name } : { kind: 'emoji', emoji: art.emoji }
    }
  }
}

export function ProductArt({ art, size = 'md', className }: ProductArtProps) {
  const normalized = normalizeArt(art)

  if (normalized.kind === 'icon') {
    return (
      <ProductIcon
        name={normalized.name}
        color={normalized.color}
        className={cn(sizeClasses[size], className)}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        emojiSizeClasses[size],
        'inline-flex shrink-0 items-center justify-center leading-none',
        className,
      )}
    >
      {normalized.emoji}
    </span>
  )
}
