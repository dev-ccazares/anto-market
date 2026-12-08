import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SEED_PRODUCTS } from '../../data/products'
import { buildOrder } from '../../services/orders/orderLogic'
import { OPEN_ORDER_STATUSES, type Order, type OrderStatus } from '../../types/orders'
import { formatDate } from '../../utils/format'
import { CustomerOrders } from './CustomerOrders'
import { getOrderHistoryPage } from './orderHistory'

function makeOrder(index: number, status: OrderStatus = 'delivered'): Order {
  const result = buildOrder({
    id: `order-${index}`,
    storeId: 'A7K2M9',
    clientId: 'client-1',
    customerName: 'Luna',
    table: 1,
    items: [{ productId: 'leche', quantity: 1 }],
    products: SEED_PRODUCTS,
    source: 'remote',
    status,
    now: 1_700_000_000_000 + index * 60_000,
  })
  if (!result.ok) throw new Error('Could not build test order')
  return result.order
}

describe('customer order history pages', () => {
  it('shows only the latest order and its predecessor by default without mutating the input', () => {
    const orders = [makeOrder(1), makeOrder(3), makeOrder(2)]
    const original = [...orders]
    const page = getOrderHistoryPage(orders)

    expect(page.orders.map((order) => order.id)).toEqual(['order-3', 'order-2'])
    expect(page.pageIndex).toBe(0)
    expect(page.pageCount).toBe(2)
    expect(orders).toEqual(original)
  })

  it.each(OPEN_ORDER_STATUSES)('keeps a %s order first, ahead of newer closed attempts', (status) => {
    const page = getOrderHistoryPage([
      makeOrder(1, status),
      makeOrder(2),
      makeOrder(3, 'rejected'),
    ])

    expect(page.orders.map((order) => order.id)).toEqual(['order-1', 'order-3'])
  })

  it('paginates the full history, including orders beyond the old twelve-order limit', () => {
    const orders = Array.from({ length: 15 }, (_, index) => makeOrder(index + 1))
    const pageCount = getOrderHistoryPage(orders).pageCount
    const pages = Array.from({ length: pageCount }, (_, index) => getOrderHistoryPage(orders, index))
    const ids = pages.flatMap((page) => page.orders.map((order) => order.id))

    expect(pageCount).toBe(8)
    expect(pages.every((page) => page.orders.length <= 2)).toBe(true)
    expect(pages.at(-1)?.orders.map((order) => order.id)).toEqual(['order-1'])
    expect(ids).toEqual([...orders].reverse().map((order) => order.id))
    expect(new Set(ids).size).toBe(orders.length)
  })

  it('clamps the page when the history shrinks or a page is outside the available range', () => {
    const orders = [makeOrder(3), makeOrder(2), makeOrder(1)]

    expect(getOrderHistoryPage(orders, -1).pageIndex).toBe(0)
    expect(getOrderHistoryPage(orders, 20).pageIndex).toBe(1)
    expect(getOrderHistoryPage(orders.slice(0, 1), 1).pageIndex).toBe(0)
    expect(getOrderHistoryPage([], 2)).toEqual({ orders: [], pageIndex: 0, pageCount: 1 })
  })

  it('keeps the selected history page when an order status is updated', () => {
    const orders = [makeOrder(5, 'preparing'), makeOrder(4), makeOrder(3), makeOrder(2), makeOrder(1)]
    const before = getOrderHistoryPage(orders, 1)
    const after = getOrderHistoryPage(
      orders.map((order) => order.id === 'order-5' ? { ...order, status: 'ready' as const } : order),
      1,
    )

    expect(after.orders.map((order) => order.id)).toEqual(before.orders.map((order) => order.id))
    expect(after.pageIndex).toBe(1)
  })
})

describe('customer order history presentation', () => {
  it('keeps the empty state without pagination', () => {
    const html = renderToStaticMarkup(<CustomerOrders orders={[]} />)

    expect(html).toContain('Aún no has pedido nada.')
    expect(html).not.toContain('<nav')
  })

  it.each([1, 2])('does not show pagination for %i orders', (count) => {
    const orders = Array.from({ length: count }, (_, index) => makeOrder(index + 1))
    const html = renderToStaticMarkup(<CustomerOrders orders={orders} />)

    expect(html.match(/<li\b/g)).toHaveLength(count)
    expect(html).not.toContain('<nav')
  })

  it('renders two orders and accessible navigation, starting with the current page', () => {
    const current = makeOrder(3, 'preparing')
    const previous = makeOrder(2)
    const older = makeOrder(1)
    const html = renderToStaticMarkup(<CustomerOrders orders={[older, current, previous]} />)
    const buttons = html.match(/<button\b[^>]*>/g) ?? []

    expect(html.match(/<li\b/g)).toHaveLength(2)
    expect(html).toContain(formatDate(current.createdAt))
    expect(html).toContain(formatDate(previous.createdAt))
    expect(html).not.toContain(formatDate(older.createdAt))
    expect(html).toContain('aria-label="Historial de pedidos"')
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-live="polite"')
    expect(buttons.find((button) => button.includes('más recientes'))).toContain('disabled=""')
    expect(buttons.find((button) => button.includes('más antiguos'))).not.toContain('disabled=""')
    expect(html).toContain('Recientes')
    expect(html).toContain('Antiguos')
  })
})
