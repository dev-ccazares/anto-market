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

/**
 * Old databases and saved orders may still carry an emoji. It is only used to
 * pick the matching drawing: emojis are never rendered, because the menu is
 * exclusively hand-drawn SVG art.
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

type NormalizedArt = { name: ProductIconName; color?: string }

/** Single place that understands every stored art shape. */
function normalizeArt(art: ProductArtType): NormalizedArt {
  switch (art.kind) {
    case 'icon':
      return { name: art.name, color: art.color }
    case 'cupcake':
      return { name: 'cupcake', color: art.color }
    case 'emoji':
      // Unknown legacy emojis fall back to the brand cupcake, never to text art.
      return { name: legacyEmojiIcons[art.emoji] ?? 'cupcake' }
  }
}

export function ProductArt({ art, size = 'md', className }: ProductArtProps) {
  const normalized = normalizeArt(art)

  return (
    <ProductIcon
      name={normalized.name}
      color={normalized.color}
      className={cn(sizeClasses[size], className)}
    />
  )
}
