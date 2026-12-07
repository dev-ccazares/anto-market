import {
  MAX_LINES_PER_ORDER,
  MAX_QUANTITY_PER_PRODUCT,
  type OrderLine,
  type PricedOrderLine,
  type Product,
} from '../../types/catalog'
import type { Order, OrderSource, OrderStatus } from '../../types/orders'
import { generateUuid } from '../../utils/ids'

export type PriceResult =
  | { ok: true; lines: PricedOrderLine[]; total: number }
  | { ok: false; reason: string }

/**
 * Prices an order using the store menu only. Client supplied prices/totals are
 * never trusted.
 */
export function priceOrderLines(
  items: OrderLine[],
  products: Product[],
  options: { allowUnavailable?: boolean } = {},
): PriceResult {
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, reason: 'El pedido está vacío.' }
  }
  if (items.length > MAX_LINES_PER_ORDER) {
    return { ok: false, reason: 'El pedido tiene demasiados productos.' }
  }

  const byId = new Map(products.map((product) => [product.id, product]))
  const seen = new Set<string>()
  const lines: PricedOrderLine[] = []

  for (const item of items) {
    if (!item || typeof item.productId !== 'string') {
      return { ok: false, reason: 'Producto inválido.' }
    }
    if (seen.has(item.productId)) {
      return { ok: false, reason: 'Producto repetido en el pedido.' }
    }
    seen.add(item.productId)
    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_QUANTITY_PER_PRODUCT
    ) {
      return { ok: false, reason: 'Cantidad fuera de rango.' }
    }
    const product = byId.get(item.productId)
    if (!product) {
      return { ok: false, reason: 'Ese producto no está en el menú.' }
    }
    if (!product.available && !options.allowUnavailable) {
      return { ok: false, reason: `${product.name} no está disponible.` }
    }
    lines.push({
      productId: product.id,
      quantity: item.quantity,
      name: product.name,
      plural: product.plural,
      unitPrice: product.price,
      lineTotal: product.price * item.quantity,
      art: { ...product.art },
    })
  }

  const total = lines.reduce((sum, line) => sum + line.lineTotal, 0)
  return { ok: true, lines, total }
}

export interface BuildOrderInput {
  storeId: string
  clientId: string | null
  customerName: string
  table: number | null
  items: OrderLine[]
  products: Product[]
  source: OrderSource
  status?: OrderStatus
  id?: string
  now?: number
}

export type BuildOrderResult = { ok: true; order: Order } | { ok: false; reason: string }

export function buildOrder(input: BuildOrderInput): BuildOrderResult {
  const priced = priceOrderLines(input.items, input.products)
  if (!priced.ok) return priced
  const now = input.now ?? Date.now()
  return {
    ok: true,
    order: {
      id: input.id ?? generateUuid(),
      storeId: input.storeId,
      clientId: input.clientId,
      customerName: input.customerName.trim().slice(0, 60) || 'Amiguito',
      table: input.table,
      items: input.items.map((item) => ({ ...item })),
      pricedItems: priced.lines,
      total: priced.total,
      status: input.status ?? 'received',
      source: input.source,
      createdAt: now,
      updatedAt: now,
      ackedAt: null,
    },
  }
}

export function orderMatchesItems(order: Order, cart: Record<string, number>): boolean {
  const cartEntries = Object.entries(cart).filter(([, quantity]) => quantity > 0)
  if (cartEntries.length !== order.items.length) return false
  return order.items.every((item) => cart[item.productId] === item.quantity)
}

export function orderTotalFromCart(cart: Record<string, number>, products: Product[]): number {
  const byId = new Map(products.map((product) => [product.id, product]))
  return Object.entries(cart).reduce((sum, [id, quantity]) => {
    const product = byId.get(id)
    return product ? sum + product.price * quantity : sum
  }, 0)
}
