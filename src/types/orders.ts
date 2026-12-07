import type { OrderLine, PricedOrderLine } from './catalog'

export type OrderStatus =
  | 'pending_confirmation'
  | 'received'
  | 'preparing'
  | 'ready'
  | 'delivered'
  | 'cancelled'

export type OrderSource = 'surprise' | 'manual' | 'remote'

export interface Order {
  /** Globally unique Order ID (uuid). */
  id: string
  storeId: string
  /** Client ID of the customer, null for local store orders. */
  clientId: string | null
  customerName: string
  table: number | null
  items: OrderLine[]
  pricedItems: PricedOrderLine[]
  total: number
  status: OrderStatus
  source: OrderSource
  createdAt: number
  updatedAt: number
  ackedAt: number | null
}

export interface Sale {
  id: string
  storeId: string
  orderId: string
  total: number
  items: PricedOrderLine[]
  source: OrderSource
  clientId: string | null
  createdAt: number
}

export interface CartRecord {
  /** `${storeId}:${clientId}` */
  key: string
  storeId: string
  clientId: string
  items: Record<string, number>
  updatedAt: number
}

export interface OutboxRecord {
  orderId: string
  storeId: string
  clientId: string
  createdAt: number
  lastAttemptAt: number
  attempts: number
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_confirmation: 'Enviando…',
  received: 'Recibido',
  preparing: 'Preparando',
  ready: 'Listo',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
}

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = ['received', 'preparing', 'ready']

export function isActiveOrder(order: Order): boolean {
  return ACTIVE_ORDER_STATUSES.includes(order.status)
}
