/** Hand-drawn SVG icon used by the menu. */
export const PRODUCT_ICON_NAMES = [
  'cupcake',
  'cookie',
  'cake',
  'eggs',
  'orange-juice',
  'rice-egg',
  'ice-cream',
  'pizza',
  'sandwich',
  'milk',
] as const

export type ProductIconName = (typeof PRODUCT_ICON_NAMES)[number]

export type ProductArt =
  | { kind: 'icon'; name: ProductIconName; color?: string }
  /** Legacy shape from older databases/orders; normalised to an icon. */
  | { kind: 'cupcake'; color: string }
  /** Legacy shape from older databases/orders; normalised to an icon. */
  | { kind: 'emoji'; emoji: string }

export interface Product {
  /** Stable identifier shared by store and customers. */
  id: string
  name: string
  plural: string
  price: number
  art: ProductArt
  available: boolean
  /** Display order in the menu. */
  position: number
}

export interface OrderLine {
  productId: string
  quantity: number
}

export interface PricedOrderLine extends OrderLine {
  name: string
  plural: string
  unitPrice: number
  lineTotal: number
  art: ProductArt
}

export const MAX_QUANTITY_PER_PRODUCT = 3
export const MAX_LINES_PER_ORDER = 20
