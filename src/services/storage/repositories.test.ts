import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { db, initializeDatabase } from './db'
import {
  addToOutbox,
  authenticateClient,
  findOpenOrderConflict,
  findOpenOrderForClient,
  getOrder,
  getOutboxCount,
  getSalesSummary,
  HISTORY_RETENTION_MS,
  listOrdersByClient,
  listOrdersForStore,
  listSales,
  loadCart,
  markOutboxAttempt,
  pruneHistory,
  recordSale,
  removeFromOutbox,
  saveCart,
  saveCustomerOrder,
  saveOrder,
} from './repositories'
import { SEED_PRODUCTS } from '../../data/products'
import { buildOrder } from '../orders/orderLogic'
import type { Order, Sale } from '../../types/orders'

function makeOrder(overrides: Partial<Order> = {}): Order {
  const result = buildOrder({
    id: 'order-1',
    storeId: 'A7K2M9',
    clientId: 'client-1',
    customerName: 'Anto',
    table: 2,
    items: [{ productId: 'pizza', quantity: 2 }],
    products: SEED_PRODUCTS,
    source: 'remote',
    status: 'received',
    now: Date.now(),
  })
  if (!result.ok) throw new Error('test order could not be built')
  return { ...result.order, ...overrides }
}

function makeSale(order: Order, createdAt: number): Sale {
  return {
    id: `sale-${order.id}`,
    storeId: order.storeId,
    orderId: order.id,
    total: order.total,
    items: order.pricedItems,
    source: order.source,
    clientId: order.clientId,
    createdAt,
  }
}

beforeAll(async () => {
  await initializeDatabase()
})

beforeEach(async () => {
  await Promise.all([
    db.orders.clear(),
    db.sales.clear(),
    db.sessions.clear(),
    db.clients.clear(),
    db.carts.clear(),
    db.outbox.clear(),
  ])
})

describe('order persistence and idempotency', () => {
  it('preserves other owners and their outbox entries when IDs coincide', async () => {
    const pending = makeOrder({ status: 'pending_confirmation' })
    await saveOrder(pending)
    await addToOutbox(pending.storeId, 'client-1', pending.id)
    const other = makeOrder({ storeId: 'B8L3N4' })
    expect(await saveCustomerOrder(other.storeId, 'client-1', other)).toBe(false)
    expect(await saveCustomerOrder(pending.storeId, 'client-1', other)).toBe(false)
    expect(await saveCustomerOrder(pending.storeId, 'client-2', makeOrder({ clientId: 'client-2' }))).toBe(false)
    expect(await getOrder(pending.id)).toEqual(pending)
    expect(await getOutboxCount(pending.storeId, 'client-1')).toBe(1)
    expect(await saveCustomerOrder(pending.storeId, 'client-1', makeOrder())).toBe(true)
    expect((await getOrder(pending.id))?.status).toBe('received')
    expect(await getOutboxCount(pending.storeId, 'client-1')).toBe(0)
  })

  it('stores one row when the same Order ID is saved twice', async () => {
    const order = makeOrder()
    await saveOrder(order)
    await saveOrder(order)

    expect(await db.orders.count()).toBe(1)
    expect(await getOrder(order.id)).toEqual(order)
  })

  it('keeps the first acknowledged order when a retry arrives later', async () => {
    const first = makeOrder({ status: 'received', ackedAt: 1_700_000_000_100 })
    await saveOrder(first)

    const retry = makeOrder({ status: 'pending_confirmation', ackedAt: null })
    const existing = await getOrder(retry.id)
    expect(existing?.status).toBe('received')
    expect(existing?.ackedAt).toBe(1_700_000_000_100)

    // The host acknowledges the existing row instead of replacing it.
    await saveOrder(existing ?? retry)
    expect(await db.orders.count()).toBe(1)
    expect((await getOrder(retry.id))?.status).toBe('received')
  })

  it('scopes customer orders to their store and client', async () => {
    await saveOrder(makeOrder())
    await saveOrder(makeOrder({ id: 'order-2', storeId: 'B8L3N4' }))
    await saveOrder(makeOrder({ id: 'order-3', clientId: 'client-2' }))

    const orders = await listOrdersByClient('A7K2M9', 'client-1')
    expect(orders.map((order) => order.id)).toEqual(['order-1'])
  })

  it('records a sale once and summarises it', async () => {
    const order = makeOrder({ status: 'delivered' })
    await saveOrder(order)
    await recordSale(order)
    await recordSale({ ...order, id: 'order-2' })

    const summary = await getSalesSummary('A7K2M9')
    expect(summary).toEqual({ count: 2, total: 12 })
  })
})

describe('one-day history retention', () => {
  it('hides sales and finished orders older than a day but keeps open orders', async () => {
    const now = Date.now()
    const old = now - HISTORY_RETENTION_MS - 1_000
    const oldDelivered = makeOrder({
      id: 'old-delivered',
      status: 'delivered',
      createdAt: old,
      updatedAt: old,
    })
    const oldOpen = makeOrder({ id: 'old-open', status: 'preparing', createdAt: old, updatedAt: old })
    const recent = makeOrder({ id: 'recent', status: 'delivered' })

    await Promise.all([saveOrder(oldDelivered), saveOrder(oldOpen), saveOrder(recent)])
    await db.sales.bulkPut([makeSale(oldDelivered, old), makeSale(recent, now)])

    expect((await listOrdersForStore('A7K2M9')).map((order) => order.id).sort()).toEqual([
      'old-open',
      'recent',
    ])
    expect((await listOrdersByClient('A7K2M9', 'client-1')).map((order) => order.id).sort()).toEqual([
      'old-open',
      'recent',
    ])
    expect((await listSales('A7K2M9')).map((sale) => sale.id)).toEqual(['sale-recent'])
    expect(await getSalesSummary('A7K2M9')).toEqual({ count: 1, total: 6 })
  })

  it('prunes only old sales and finished orders, leaving open orders and config alone', async () => {
    const now = Date.now()
    const old = now - HISTORY_RETENTION_MS - 1_000
    const oldDelivered = makeOrder({
      id: 'old-delivered',
      status: 'delivered',
      createdAt: old,
      updatedAt: old,
    })
    const oldOpen = makeOrder({ id: 'old-open', status: 'preparing', createdAt: old, updatedAt: old })
    const recent = makeOrder({ id: 'recent', status: 'cancelled' })

    await Promise.all([saveOrder(oldDelivered), saveOrder(oldOpen), saveOrder(recent)])
    await db.sales.bulkPut([makeSale(oldDelivered, old), makeSale(recent, now)])

    expect(await pruneHistory(now)).toEqual({ orders: 1, sales: 1 })
    expect(await getOrder('old-delivered')).toBeUndefined()
    expect(await getOrder('old-open')).toEqual(oldOpen)
    expect(await getOrder('recent')).toEqual(recent)
    expect(await db.sales.count()).toBe(1)
    expect(await db.products.count()).toBeGreaterThan(0)
  })
})

describe('one order per table', () => {
  it('finds the open order for a customer and ignores finished orders', async () => {
    await saveOrder(makeOrder({ status: 'received' }))
    expect((await findOpenOrderForClient('A7K2M9', 'client-1'))?.id).toBe('order-1')

    await saveOrder(makeOrder({ status: 'delivered' }))
    expect(await findOpenOrderForClient('A7K2M9', 'client-1')).toBeUndefined()

    await saveOrder(makeOrder({ status: 'rejected' }))
    expect(await findOpenOrderForClient('A7K2M9', 'client-1')).toBeUndefined()
  })

  it('blocks another customer at the same table but not other tables', async () => {
    await saveOrder(makeOrder({ status: 'preparing', table: 2 }))

    const sameTable = await findOpenOrderConflict('A7K2M9', 'client-2', 2, 'new-order')
    expect(sameTable?.id).toBe('order-1')

    const otherTable = await findOpenOrderConflict('A7K2M9', 'client-2', 3, 'new-order')
    expect(otherTable).toBeUndefined()
  })

  it('ignores the order being retried and local orders', async () => {
    await saveOrder(makeOrder({ status: 'received', table: 2 }))
    expect(
      await findOpenOrderConflict('A7K2M9', 'client-1', 2, 'order-1'),
    ).toBeUndefined()

    await saveOrder(
      makeOrder({ id: 'local-order', status: 'received', table: 5, source: 'manual' }),
    )
    expect(
      await findOpenOrderConflict('A7K2M9', 'client-2', 5, 'new-order'),
    ).toBeUndefined()
  })
})

describe('outbox', () => {
  it('tracks pending orders and removes them after acknowledgement', async () => {
    await addToOutbox('A7K2M9', 'client-1', 'order-1')
    await addToOutbox('A7K2M9', 'client-1', 'order-2')
    await addToOutbox('B8L3N4', 'client-1', 'order-3')
    expect(await getOutboxCount('A7K2M9', 'client-1')).toBe(2)

    await markOutboxAttempt('order-1')
    await removeFromOutbox('order-1')
    expect(await getOutboxCount('A7K2M9', 'client-1')).toBe(1)
    expect(await getOutboxCount('B8L3N4', 'client-1')).toBe(1)
  })
})

describe('cart persistence', () => {
  it('saves, loads and clears a cart per store and client', async () => {
    await saveCart('A7K2M9', 'client-1', { pizza: 2, leche: 1 })
    expect(await loadCart('A7K2M9', 'client-1')).toEqual({ pizza: 2, leche: 1 })
    expect(await loadCart('B8L3N4', 'client-1')).toEqual({})

    await saveCart('A7K2M9', 'client-1', {})
    expect(await loadCart('A7K2M9', 'client-1')).toEqual({})
  })

  it('drops invalid quantities instead of persisting them', async () => {
    await saveCart('A7K2M9', 'client-1', { pizza: 0, leche: -1, helado: 2 })
    expect(await loadCart('A7K2M9', 'client-1')).toEqual({ helado: 2 })
  })
})

describe('session authentication', () => {
  const input = {
    storeId: 'A7K2M9',
    clientId: 'client-1',
    token: 'secret-token',
    sessionId: null,
    name: 'Anto',
    table: 2,
  }

  it('binds only one token when first-time registrations overlap', async () => {
    const attempts = await Promise.all(['token-a', 'token-b'].map(token =>
      authenticateClient({ ...input, token }),
    ))
    expect(attempts.filter(result => result.ok)).toHaveLength(1)
    expect(attempts.filter(result => !result.ok)).toEqual([{ ok: false, reason: 'invalid_session' }])
  })

  it('creates a session with an automatic table and resumes it with the same token', async () => {
    const first = await authenticateClient(input)
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.resumed).toBe(false)
    expect(first.session.id).not.toBe(input.clientId)
    expect(first.session.online).toBe(true)
    expect(first.session.table).toBe(1)

    const resumed = await authenticateClient({
      ...input,
      sessionId: first.session.id,
      name: 'Anto',
      // A customer cannot type a table: the store keeps the assigned one.
      table: 3,
    })
    expect(resumed.ok).toBe(true)
    if (!resumed.ok) return
    expect(resumed.resumed).toBe(true)
    expect(resumed.session.id).toBe(first.session.id)
    expect(resumed.session.table).toBe(1)
    expect(await db.sessions.count()).toBe(1)
  })

  it('assigns different tables to customers who join at the same time', async () => {
    const first = await authenticateClient(input)
    const second = await authenticateClient({ ...input, clientId: 'client-2', name: 'Ana' })
    const third = await authenticateClient({ ...input, clientId: 'client-3', name: 'Luis' })
    expect(first.ok && second.ok && third.ok).toBe(true)
    if (!first.ok || !second.ok || !third.ok) return
    expect([first.session.table, second.session.table, third.session.table]).toEqual([1, 2, 3])
  })

  it('reassigns a resumed table when another customer is using it', async () => {
    const first = await authenticateClient(input)
    expect(first.ok).toBe(true)
    if (!first.ok) return
    // Simulate the first customer going offline without an open order.
    await db.sessions.update(`${input.storeId}:${input.clientId}`, { online: false })

    const other = await authenticateClient({ ...input, clientId: 'client-2', name: 'Ana' })
    expect(other.ok).toBe(true)
    if (!other.ok) return
    expect(other.session.table).toBe(1)

    const resumed = await authenticateClient({ ...input, sessionId: first.session.id })
    expect(resumed.ok).toBe(true)
    if (!resumed.ok) return
    expect(resumed.session.table).toBe(2)
  })

  it('does not assign a table that still has an open order', async () => {
    const first = await authenticateClient(input)
    expect(first.ok).toBe(true)
    if (!first.ok) return
    await db.sessions.update(`${input.storeId}:${input.clientId}`, { online: false })
    await saveOrder(makeOrder({ table: first.session.table, status: 'preparing' }))

    const next = await authenticateClient({ ...input, clientId: 'client-2', name: 'Ana' })
    expect(next.ok).toBe(true)
    if (!next.ok) return
    expect(next.session.table).toBe(2)
  })

  it('rejects a mismatched token without creating a second session', async () => {
    const first = await authenticateClient(input)
    expect(first.ok).toBe(true)

    const rejected = await authenticateClient({ ...input, token: 'other-token' })
    expect(rejected.ok).toBe(false)
    if (rejected.ok) return
    expect(rejected.reason).toBe('invalid_session')
    expect(await db.sessions.count()).toBe(1)
  })

  it('keeps separate sessions for the same client in different stores', async () => {
    const first = await authenticateClient(input)
    const second = await authenticateClient({ ...input, storeId: 'B8L3N4' })
    expect(first.ok && second.ok).toBe(true)
    if (!first.ok || !second.ok) return
    expect(second.session.id).not.toBe(first.session.id)
    expect(second.resumed).toBe(false)
    expect(await db.sessions.count()).toBe(2)
  })
})
