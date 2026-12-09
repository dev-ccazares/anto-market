import { PRODUCT_ICON_NAMES, type OrderLine, type PricedOrderLine, type Product } from './catalog'
import type { StoreAvailability, StoreClosedReason } from './identity'
import type { Order, OrderStatus } from './orders'

export const PROTOCOL_VERSION = 1 as const

export interface SessionInfo {
  id: string
  clientId: string
  name: string
  table: number
}

export interface HelloPayload {
  storeId: string
  clientId: string
  token: string
  sessionId: string | null
  name: string
  table: number
}

export interface StoreProfilePayload {
  storeName: string
  chefName?: string
  /** Style chosen by the store, used for words like "Nuestro/Nuestra". */
  theme?: 'girl' | 'boy'
}

export interface WelcomePayload extends StoreProfilePayload {
  storeId: string
  availability: StoreAvailability
  menu: Product[]
  session: SessionInfo
  orders: Order[]
  resumed: boolean
}

export interface SessionRejectedPayload {
  reason: 'invalid_session' | 'store_mismatch' | 'unknown'
  message: string
}

export interface PingPayload {
  nonce: string
}

export interface PongPayload {
  nonce: string
  open: boolean
  reason: StoreClosedReason | null
}

export interface StoreStatusPayload {
  availability: StoreAvailability
  profile?: StoreProfilePayload
}

export interface StoreOpenPayload {
  at: number
}

export interface StoreClosedPayload {
  reason: StoreClosedReason
  at: number
}

export interface MenuSyncPayload {
  menu: Product[]
}

export interface OrderCreatePayload {
  orderId: string
  storeId: string
  clientId: string
  sessionId: string
  name: string
  table: number
  items: OrderLine[]
}

export interface OrderAckPayload {
  order: Order
}

export interface OrderUpdatePayload {
  order: Order
}

export interface OrderReadyPayload {
  orderId: string
  status: OrderStatus
  updatedAt: number
}

export interface OrderCancelledPayload {
  orderId: string
  reason: string
}

export interface StateSyncPayload {
  availability: StoreAvailability | null
  menu: Product[] | null
  orders: Order[] | null
}

export interface ErrorPayload {
  code: string
  message: string
  /** Present when the error refers to a specific order (e.g. table busy). */
  orderId?: string
}

export interface MessagePayloads {
  HELLO: HelloPayload
  WELCOME: WelcomePayload
  SESSION_RESUME: HelloPayload
  SESSION_REJECTED: SessionRejectedPayload
  PING: PingPayload
  PONG: PongPayload
  STORE_STATUS: StoreStatusPayload
  STORE_OPEN: StoreOpenPayload
  STORE_CLOSED: StoreClosedPayload
  MENU_SYNC: MenuSyncPayload
  ORDER_CREATE: OrderCreatePayload
  ORDER_ACK: OrderAckPayload
  ORDER_UPDATE: OrderUpdatePayload
  ORDER_READY: OrderReadyPayload
  ORDER_CANCELLED: OrderCancelledPayload
  STATE_SYNC: StateSyncPayload
  ERROR: ErrorPayload
}

export type MessageType = keyof MessagePayloads

export type Message = {
  [K in MessageType]: {
    v: typeof PROTOCOL_VERSION
    id: string
    type: K
    ts: number
    payload: MessagePayloads[K]
  }
}[MessageType]

export type MessageOf<T extends MessageType> = Extract<Message, { type: T }>

export const MESSAGE_TYPES: MessageType[] = [
  'HELLO',
  'WELCOME',
  'SESSION_RESUME',
  'SESSION_REJECTED',
  'PING',
  'PONG',
  'STORE_STATUS',
  'STORE_OPEN',
  'STORE_CLOSED',
  'MENU_SYNC',
  'ORDER_CREATE',
  'ORDER_ACK',
  'ORDER_UPDATE',
  'ORDER_READY',
  'ORDER_CANCELLED',
  'STATE_SYNC',
  'ERROR',
]

export const ORDER_STATUSES: OrderStatus[] = [
  'pending_confirmation',
  'received',
  'preparing',
  'ready',
  'delivered',
  'cancelled',
  'rejected',
]

export const STORE_CLOSED_REASONS: StoreClosedReason[] = [
  'manual',
  'offline',
  'heartbeat_timeout',
  'disconnected',
  'host_offline',
  'unknown',
]

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown, max = 500): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max
}

function isOptionalString(value: unknown, max = 500): value is string | undefined {
  return value === undefined || (typeof value === 'string' && value.length <= max)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
}

function isBoundedInt(value: unknown, min: number, max: number): value is number {
  return isInt(value) && value >= min && value <= max
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean'
}

function isArt(value: unknown): boolean {
  if (!isRecord(value)) return false
  if (value.kind === 'cupcake') return isString(value.color, 20)
  if (value.kind === 'emoji') return isString(value.emoji, 20)
  if (value.kind === 'icon') {
    return (
      typeof value.name === 'string' &&
      (PRODUCT_ICON_NAMES as readonly string[]).includes(value.name) &&
      (value.color === undefined || isString(value.color, 20))
    )
  }
  return false
}

export function isProduct(value: unknown): value is Product {
  if (!isRecord(value)) return false
  return (
    isString(value.id, 80) &&
    isString(value.name, 120) &&
    isString(value.plural, 160) &&
    isFiniteNumber(value.price) &&
    value.price >= 0 &&
    value.price <= 10_000 &&
    isArt(value.art) &&
    isBoolean(value.available) &&
    isBoundedInt(value.position, 0, 1_000)
  )
}

export function isProductList(value: unknown): value is Product[] {
  return Array.isArray(value) && value.length <= 200 && value.every(isProduct)
}

export function isOrderLine(value: unknown): value is OrderLine {
  if (!isRecord(value)) return false
  return isString(value.productId, 80) && isBoundedInt(value.quantity, 1, 3)
}

export function isPricedOrderLine(value: unknown): value is PricedOrderLine {
  if (!isRecord(value)) return false
  return (
    isString(value.productId, 80) &&
    isString(value.name, 120) &&
    isString(value.plural, 160) &&
    isBoundedInt(value.quantity, 1, 3) &&
    isFiniteNumber(value.unitPrice) &&
    value.unitPrice >= 0 &&
    isFiniteNumber(value.lineTotal) &&
    value.lineTotal >= 0 &&
    isArt(value.art)
  )
}

export function isOrder(value: unknown): value is Order {
  if (!isRecord(value)) return false
  return (
    isString(value.id, 80) &&
    isString(value.storeId, 80) &&
    (value.clientId === null || isString(value.clientId, 80)) &&
    isString(value.customerName, 120) &&
    (value.table === null || isBoundedInt(value.table, 1, 99)) &&
    Array.isArray(value.items) &&
    value.items.length <= 20 &&
    value.items.every(isOrderLine) &&
    Array.isArray(value.pricedItems) &&
    value.pricedItems.length <= 20 &&
    value.pricedItems.every(isPricedOrderLine) &&
    isFiniteNumber(value.total) &&
    value.total >= 0 &&
    ORDER_STATUSES.includes(value.status as OrderStatus) &&
    (value.source === 'surprise' || value.source === 'manual' || value.source === 'remote') &&
    isFiniteNumber(value.createdAt) &&
    isFiniteNumber(value.updatedAt) &&
    (value.ackedAt === null || isFiniteNumber(value.ackedAt))
  )
}

export function isOrderList(value: unknown): value is Order[] {
  return Array.isArray(value) && value.length <= 500 && value.every(isOrder)
}

export function isAvailability(value: unknown): value is StoreAvailability {
  if (!isRecord(value)) return false
  return (
    isBoolean(value.open) &&
    (value.reason === null || STORE_CLOSED_REASONS.includes(value.reason as StoreClosedReason)) &&
    isFiniteNumber(value.updatedAt)
  )
}

function isSessionInfo(value: unknown): value is SessionInfo {
  if (!isRecord(value)) return false
  return (
    isString(value.id, 80) &&
    isString(value.clientId, 80) &&
    isString(value.name, 120) &&
    isBoundedInt(value.table, 1, 99)
  )
}

function isHelloPayload(value: unknown): value is HelloPayload {
  if (!isRecord(value)) return false
  return (
    isString(value.storeId, 80) &&
    isString(value.clientId, 80) &&
    isString(value.token, 300) &&
    (value.sessionId === null || isString(value.sessionId, 80)) &&
    isString(value.name, 120) &&
    isBoundedInt(value.table, 1, 99)
  )
}

function isStoreProfile(value: unknown): value is StoreProfilePayload {
  return (
    isRecord(value) &&
    isString(value.storeName, 120) &&
    (value.chefName === undefined || isString(value.chefName, 40)) &&
    (value.theme === undefined || value.theme === 'girl' || value.theme === 'boy')
  )
}

function validatePayload(type: MessageType, payload: unknown): boolean {
  if (!isRecord(payload)) return false
  switch (type) {
    case 'HELLO':
    case 'SESSION_RESUME':
      return isHelloPayload(payload)
    case 'WELCOME': {
      return (
        isString(payload.storeId, 80) &&
        isStoreProfile(payload) &&
        isAvailability(payload.availability) &&
        isProductList(payload.menu) &&
        isSessionInfo(payload.session) &&
        isOrderList(payload.orders) &&
        isBoolean(payload.resumed)
      )
    }
    case 'SESSION_REJECTED':
      return (
        (payload.reason === 'invalid_session' ||
          payload.reason === 'store_mismatch' ||
          payload.reason === 'unknown') &&
        isString(payload.message, 300)
      )
    case 'PING':
      return isString(payload.nonce, 80)
    case 'PONG':
      return (
        isString(payload.nonce, 80) &&
        isBoolean(payload.open) &&
        (payload.reason === null || STORE_CLOSED_REASONS.includes(payload.reason as StoreClosedReason))
      )
    case 'STORE_STATUS':
      return (
        isAvailability(payload.availability) &&
        (payload.profile === undefined || isStoreProfile(payload.profile))
      )
    case 'STORE_OPEN':
      return isFiniteNumber(payload.at)
    case 'STORE_CLOSED':
      return (
        STORE_CLOSED_REASONS.includes(payload.reason as StoreClosedReason) && isFiniteNumber(payload.at)
      )
    case 'MENU_SYNC':
      return isProductList(payload.menu)
    case 'ORDER_CREATE':
      return (
        isString(payload.orderId, 80) &&
        isString(payload.storeId, 80) &&
        isString(payload.clientId, 80) &&
        isString(payload.sessionId, 80) &&
        isString(payload.name, 120) &&
        isBoundedInt(payload.table, 1, 99) &&
        Array.isArray(payload.items) &&
        payload.items.length > 0 &&
        payload.items.length <= 20 &&
        payload.items.every(isOrderLine)
      )
    case 'ORDER_ACK':
    case 'ORDER_UPDATE':
      return isOrder(payload.order)
    case 'ORDER_READY':
      return (
        isString(payload.orderId, 80) &&
        ORDER_STATUSES.includes(payload.status as OrderStatus) &&
        isFiniteNumber(payload.updatedAt)
      )
    case 'ORDER_CANCELLED':
      return isString(payload.orderId, 80) && isOptionalString(payload.reason, 300)
    case 'STATE_SYNC':
      return (
        (payload.availability === null || isAvailability(payload.availability)) &&
        (payload.menu === null || isProductList(payload.menu)) &&
        (payload.orders === null || isOrderList(payload.orders))
      )
    case 'ERROR':
      return (
        isString(payload.code, 80) &&
        isString(payload.message, 300) &&
        (payload.orderId === undefined || isString(payload.orderId, 80))
      )
    default:
      return false
  }
}

function isMessageType(value: unknown): value is MessageType {
  return typeof value === 'string' && (MESSAGE_TYPES as string[]).includes(value)
}

/**
 * Validates an untrusted message at runtime. Returns null when the envelope or
 * the payload does not match the versioned protocol.
 */
export function parseMessage(raw: unknown): Message | null {
  let value: unknown = raw
  if (typeof raw === 'string') {
    if (raw.length > 250_000) return null
    try {
      value = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!isRecord(value)) return null
  if (value.v !== PROTOCOL_VERSION) return null
  if (!isString(value.id, 100)) return null
  if (!isMessageType(value.type)) return null
  if (!isFiniteNumber(value.ts)) return null
  if (!validatePayload(value.type, value.payload)) return null
  return value as unknown as Message
}

export function makeMessage<T extends MessageType>(
  type: T,
  payload: MessagePayloads[T],
  idFactory: () => string = defaultIdFactory,
): MessageOf<T> {
  return {
    v: PROTOCOL_VERSION,
    id: idFactory(),
    type,
    ts: Date.now(),
    payload,
  } as MessageOf<T>
}

function defaultIdFactory(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}
