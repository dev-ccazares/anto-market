export type ProductArt =
  | { kind: 'cupcake'; color: string }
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
