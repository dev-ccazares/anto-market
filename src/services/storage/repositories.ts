import { cloneSeedProducts } from '../../data/products'
import type { Product } from '../../types/catalog'
import type { KnownClient, SessionRecord } from '../../types/identity'
import { isOpenOrder, type CartRecord, type Order, type OutboxRecord, type Sale } from '../../types/orders'
import { cartKey, generateUuid, sessionKey } from '../../utils/ids'
import { db, type MenuCacheRecord } from './db'

/* -------------------------------------------------------------------------- */
/* Products                                                                   */
/* -------------------------------------------------------------------------- */

export async function listProducts(): Promise<Product[]> {
  const products = await db.products.toArray()
  return products.sort((a, b) => a.position - b.position)
}

export async function saveProduct(product: Product): Promise<void> {
  await db.products.put(product)
}

export async function updateProductPrice(productId: string, price: number): Promise<Product | null> {
  const product = await db.products.get(productId)
  if (!product) return null
  const next: Product = {
    ...product,
    price: Math.max(0, Math.min(999, Math.round(price))),
  }
  await db.products.put(next)
  return next
}

export async function setProductAvailable(productId: string, available: boolean): Promise<Product | null> {
  const product = await db.products.get(productId)
  if (!product) return null
  const next = { ...product, available }
  await db.products.put(next)
  return next
}

export async function resetProductMenu(): Promise<Product[]> {
  const products = cloneSeedProducts()
  await db.products.bulkPut(products)
  return products
}

export async function saveMenuCache(storeId: string, products: Product[]): Promise<void> {
  const record: MenuCacheRecord = {
    storeId,
    products,
    updatedAt: Date.now(),
  }
  await db.menus.put(record)
}

export async function loadMenuCache(storeId: string): Promise<Product[] | null> {
  const record = await db.menus.get(storeId)
  return record?.products ?? null
}

/* -------------------------------------------------------------------------- */
/* Orders and sales                                                           */
/* -------------------------------------------------------------------------- */

/** Sales and finished orders are removed after one day of local history. */
export const HISTORY_RETENTION_MS = 24 * 60 * 60 * 1000

export interface HistoryPruneResult {
  orders: number
  sales: number
}

function historyCutoff(now: number): number {
  return now - HISTORY_RETENTION_MS
}

/**
 * Open orders always stay: they still own a table and may be waiting for the
 * store. Only finished orders age out, using the moment they were last touched.
 */
function isHistoricOrder(order: Order, cutoff: number): boolean {
  return !isOpenOrder(order) && order.updatedAt < cutoff
}

/**
 * Deletes sales and finished orders older than one day. Products, clients,
 * sessions, carts and the rest of the configuration are never touched.
 */
export async function pruneHistory(now = Date.now()): Promise<HistoryPruneResult> {
  const cutoff = historyCutoff(now)
  return db.transaction('rw', db.orders, db.sales, async () => {
    const sales = await db.sales.where('createdAt').below(cutoff).delete()
    const orders = await db.orders.filter((order) => isHistoricOrder(order, cutoff)).delete()
    return { orders, sales }
  })
}

export async function saveOrder(order: Order): Promise<void> {
  await db.orders.put(order)
}

/** A peer may update only its own remote orders, even when IDs collide in the shared database. */
export async function saveCustomerOrder(
  storeId: string, clientId: string, order: Order,
): Promise<boolean> {
  const owned = (item: Order) =>
    item.storeId === storeId && item.clientId === clientId && item.source === 'remote'
  if (!owned(order)) return false
  return db.transaction('rw', db.orders, db.outbox, async () => {
    const previous = await db.orders.get(order.id)
    if (previous && !owned(previous)) return false
    await db.orders.put(order)
    if (order.status !== 'pending_confirmation') {
      const pending = await db.outbox.get(order.id)
      if (pending?.storeId === storeId && pending.clientId === clientId) {
        await db.outbox.delete(order.id)
      }
    }
    return true
  })
}

export async function getOrder(orderId: string): Promise<Order | undefined> {
  return db.orders.get(orderId)
}

export async function listOrdersByClient(storeId: string, clientId: string): Promise<Order[]> {
  const cutoff = historyCutoff(Date.now())
  const orders = await db.orders.where('clientId').equals(clientId).toArray()
  return orders
    .filter((order) => order.storeId === storeId && !isHistoricOrder(order, cutoff))
    .sort((a, b) => b.createdAt - a.createdAt)
}

export async function listOrdersForStore(storeId: string, limit = 100): Promise<Order[]> {
  const cutoff = historyCutoff(Date.now())
  const orders = await db.orders.where('storeId').equals(storeId).toArray()
  return orders
    .filter((order) => !isHistoricOrder(order, cutoff))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit)
}

export async function listRemoteQueue(storeId: string): Promise<Order[]> {
  const orders = await db.orders.where('storeId').equals(storeId).toArray()
  return orders
    .filter((order) => order.source === 'remote' && order.status === 'received')
    .sort((a, b) => a.createdAt - b.createdAt)
}

/** The customer's own order that still occupies their table, if any. */
export async function findOpenOrderForClient(
  storeId: string,
  clientId: string,
): Promise<Order | undefined> {
  const orders = await listOrdersByClient(storeId, clientId)
  return orders.find(isOpenOrder)
}

/**
 * One remote order per table: returns an open order from the same client or
 * the same table. Delivered and cancelled orders free the table.
 */
export async function findOpenOrderConflict(
  storeId: string,
  clientId: string,
  table: number,
  excludeOrderId?: string,
): Promise<Order | undefined> {
  const orders = await db.orders.where('storeId').equals(storeId).toArray()
  return orders
    .filter(
      (order) =>
        order.source === 'remote' &&
        order.id !== excludeOrderId &&
        isOpenOrder(order) &&
        (order.clientId === clientId || order.table === table),
    )
    .sort((a, b) => a.createdAt - b.createdAt)[0]
}

export async function recordSale(order: Order): Promise<Sale> {
  const sale: Sale = {
    id: generateUuid(),
    storeId: order.storeId,
    orderId: order.id,
    total: order.total,
    items: order.pricedItems,
    source: order.source,
    clientId: order.clientId,
    createdAt: Date.now(),
  }
  await db.sales.put(sale)
  return sale
}

export async function listSales(storeId: string, limit = 100): Promise<Sale[]> {
  const cutoff = historyCutoff(Date.now())
  const sales = await db.sales.where('storeId').equals(storeId).toArray()
  return sales
    .filter((sale) => sale.createdAt >= cutoff)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit)
}

export async function getSalesSummary(storeId: string): Promise<{ count: number; total: number }> {
  const cutoff = historyCutoff(Date.now())
  const sales = await db.sales.where('storeId').equals(storeId).toArray()
  return sales
    .filter((sale) => sale.createdAt >= cutoff)
    .reduce(
      (summary, sale) => ({ count: summary.count + 1, total: summary.total + sale.total }),
      { count: 0, total: 0 },
    )
}

/* -------------------------------------------------------------------------- */
/* Clients and sessions                                                       */
/* -------------------------------------------------------------------------- */

export type AuthResult =
  | { ok: true; session: SessionRecord; resumed: boolean }
  | { ok: false; reason: 'invalid_session' | 'store_mismatch' | 'unknown' }

export interface AuthenticateInput {
  storeId: string
  clientId: string
  token: string
  sessionId: string | null
  name: string
  table: number
}

/** Lowest free table in the 1–99 range. */
function nextFreeTable(used: Set<number>): number {
  for (let table = 1; table <= 99; table += 1) {
    if (!used.has(table)) return table
  }
  return 1
}

/**
 * Tables are assigned by the store, never typed by the customer. A table is
 * occupied while another client is online there or while it still has an open
 * order. The read and write happen in one transaction so two customers
 * joining at the same time cannot receive the same table.
 */
export async function authenticateClient(input: AuthenticateInput): Promise<AuthResult> {
  if (!input.storeId || !input.clientId || !input.token) {
    return { ok: false, reason: 'unknown' }
  }
  const key = sessionKey(input.storeId, input.clientId)

  const now = Date.now()
  const cleanName = input.name.trim().slice(0, 40) || 'Amiguito'

  return db.transaction('rw', db.sessions, db.clients, db.orders, async (): Promise<AuthResult> => {
    const current = await db.sessions.get(key)
    if (current && current.token !== input.token) {
      return { ok: false, reason: 'invalid_session' }
    }
    const sessions = await db.sessions.where('storeId').equals(input.storeId).toArray()
    const orders = await db.orders.where('storeId').equals(input.storeId).toArray()

    const used = new Set<number>()
    for (const item of sessions) {
      if (item.online && item.clientId !== input.clientId) used.add(item.table)
    }
    for (const order of orders) {
      if (
        order.source === 'remote' &&
        order.clientId !== input.clientId &&
        order.table !== null &&
        isOpenOrder(order)
      ) {
        used.add(order.table)
      }
    }

    // A resuming customer keeps their table when it is still free. A new
    // customer always receives the lowest free table.
    const table =
      current && !used.has(current.table) ? current.table : nextFreeTable(used)

    const session: SessionRecord = current
      ? {
          ...current,
          name: cleanName,
          table,
          online: true,
          lastSeen: now,
        }
      : {
          key,
          id: generateUuid(),
          storeId: input.storeId,
          clientId: input.clientId,
          token: input.token,
          name: cleanName,
          table,
          online: true,
          createdAt: now,
          lastSeen: now,
        }

    const known = await db.clients.get(key)
    const client: KnownClient = known
      ? { ...known, name: cleanName, table, lastSeen: now }
      : {
          key,
          storeId: input.storeId,
          clientId: input.clientId,
          name: cleanName,
          table,
          createdAt: now,
          lastSeen: now,
        }

    await db.sessions.put(session)
    await db.clients.put(client)
    return { ok: true, session, resumed: Boolean(current) }
  })
}

export async function touchSession(storeId: string, clientId: string): Promise<void> {
  const key = sessionKey(storeId, clientId)
  const now = Date.now()
  await db.transaction('rw', db.sessions, db.clients, async () => {
    await db.sessions.update(key, { online: true, lastSeen: now })
    await db.clients.update(key, { lastSeen: now })
  })
}

export async function markSessionOffline(storeId: string, clientId: string): Promise<void> {
  await db.sessions.update(sessionKey(storeId, clientId), {
    online: false,
    lastSeen: Date.now(),
  })
}

export async function markAllSessionsOffline(storeId: string): Promise<void> {
  await db.sessions
    .where('storeId')
    .equals(storeId)
    .modify({ online: false, lastSeen: Date.now() })
}

export async function listKnownClients(storeId: string): Promise<KnownClient[]> {
  const clients = await db.clients.where('storeId').equals(storeId).toArray()
  return clients.sort((a, b) => b.lastSeen - a.lastSeen)
}

export async function getSession(storeId: string, clientId: string): Promise<SessionRecord | undefined> {
  return db.sessions.get(sessionKey(storeId, clientId))
}

/* -------------------------------------------------------------------------- */
/* Carts                                                                      */
/* -------------------------------------------------------------------------- */

export async function saveCart(
  storeId: string,
  clientId: string,
  items: Record<string, number>,
): Promise<void> {
  const clean = Object.fromEntries(
    Object.entries(items).filter(([, quantity]) => Number.isInteger(quantity) && quantity > 0),
  )
  if (Object.keys(clean).length === 0) {
    await db.carts.delete(cartKey(storeId, clientId))
    return
  }
  const record: CartRecord = {
    key: cartKey(storeId, clientId),
    storeId,
    clientId,
    items: clean,
    updatedAt: Date.now(),
  }
  await db.carts.put(record)
}

export async function loadCart(storeId: string, clientId: string): Promise<Record<string, number>> {
  const record = await db.carts.get(cartKey(storeId, clientId))
  return record?.items ?? {}
}

export async function clearCartRecord(storeId: string, clientId: string): Promise<void> {
  await db.carts.delete(cartKey(storeId, clientId))
}

/* -------------------------------------------------------------------------- */
/* Outbox (orders pending acknowledgement)                                    */
/* -------------------------------------------------------------------------- */

export async function addToOutbox(storeId: string, clientId: string, orderId: string): Promise<void> {
  const record: OutboxRecord = {
    orderId,
    storeId,
    clientId,
    createdAt: Date.now(),
    lastAttemptAt: Date.now(),
    attempts: 1,
  }
  await db.outbox.put(record)
}

export async function markOutboxAttempt(orderId: string): Promise<void> {
  const record = await db.outbox.get(orderId)
  if (!record) return
  await db.outbox.put({
    ...record,
    lastAttemptAt: Date.now(),
    attempts: record.attempts + 1,
  })
}

export async function removeFromOutbox(orderId: string): Promise<void> {
  await db.outbox.delete(orderId)
}

export async function listOutbox(storeId: string, clientId: string): Promise<OutboxRecord[]> {
  const records = await db.outbox.where('storeId').equals(storeId).toArray()
  return records
    .filter((record) => record.clientId === clientId)
    .sort((a, b) => a.createdAt - b.createdAt)
}

export async function getOutboxCount(storeId: string, clientId: string): Promise<number> {
  const records = await listOutbox(storeId, clientId)
  return records.length
}
