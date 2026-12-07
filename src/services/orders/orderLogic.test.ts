import { describe, expect, it } from 'vitest'
import { SEED_PRODUCTS } from '../../data/products'
import {
  buildOrder,
  orderMatchesItems,
  orderTotalFromCart,
  priceOrderLines,
} from './orderLogic'

describe('priceOrderLines', () => {
  it('uses the store menu and calculates the total', () => {
    const result = priceOrderLines(
      [
        { productId: 'cupcake-chocolate', quantity: 2 },
        { productId: 'jugo-naranja', quantity: 1 },
      ],
      SEED_PRODUCTS,
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.total).toBe(6)
    expect(result.lines).toHaveLength(2)
    expect(result.lines[0]).toMatchObject({
      productId: 'cupcake-chocolate',
      quantity: 2,
      unitPrice: 2,
      lineTotal: 4,
    })
  })

  it('rejects empty, repeated, unknown and out-of-range lines', () => {
    expect(priceOrderLines([], SEED_PRODUCTS).ok).toBe(false)
    expect(
      priceOrderLines(
        [
          { productId: 'pizza', quantity: 1 },
          { productId: 'pizza', quantity: 1 },
        ],
        SEED_PRODUCTS,
      ).ok,
    ).toBe(false)
    expect(priceOrderLines([{ productId: 'no-existe', quantity: 1 }], SEED_PRODUCTS).ok).toBe(false)
    expect(priceOrderLines([{ productId: 'pizza', quantity: 4 }], SEED_PRODUCTS).ok).toBe(false)
    expect(priceOrderLines([{ productId: 'pizza', quantity: 0 }], SEED_PRODUCTS).ok).toBe(false)
  })

  it('rejects unavailable products unless the caller explicitly allows them', () => {
    const menu = SEED_PRODUCTS.map((product) =>
      product.id === 'helado' ? { ...product, available: false } : product,
    )
    expect(priceOrderLines([{ productId: 'helado', quantity: 1 }], menu).ok).toBe(false)
    expect(
      priceOrderLines([{ productId: 'helado', quantity: 1 }], menu, { allowUnavailable: true }).ok,
    ).toBe(true)
  })

  it('ignores any price supplied outside the menu', () => {
    const result = priceOrderLines([{ productId: 'pastel', quantity: 1 }], SEED_PRODUCTS)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.total).toBe(3)
    expect(result.lines[0]?.unitPrice).toBe(3)
  })
})

describe('buildOrder', () => {
  it('creates an order with the supplied id and calculated total', () => {
    const result = buildOrder({
      id: 'fixed-order-id',
      storeId: 'A7K2M9',
      clientId: 'client-1',
      customerName: '  Anto  ',
      table: 2,
      items: [{ productId: 'leche', quantity: 3 }],
      products: SEED_PRODUCTS,
      source: 'remote',
      now: 1_700_000_000_000,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.order.id).toBe('fixed-order-id')
    expect(result.order.customerName).toBe('Anto')
    expect(result.order.total).toBe(3)
    expect(result.order.createdAt).toBe(1_700_000_000_000)
    expect(result.order.status).toBe('received')
  })

  it('reuses the same order id on retry instead of creating a new order', () => {
    const first = buildOrder({
      id: 'retry-me',
      storeId: 'A7K2M9',
      clientId: 'client-1',
      customerName: 'Anto',
      table: 2,
      items: [{ productId: 'pizza', quantity: 1 }],
      products: SEED_PRODUCTS,
      source: 'remote',
    })
    const second = buildOrder({
      id: 'retry-me',
      storeId: 'A7K2M9',
      clientId: 'client-1',
      customerName: 'Anto',
      table: 2,
      items: [{ productId: 'pizza', quantity: 1 }],
      products: SEED_PRODUCTS,
      source: 'remote',
    })
    expect(first.ok && second.ok && first.order.id === second.order.id).toBe(true)
  })
})

describe('cart helpers', () => {
  it('matches an order only when every quantity is exact', () => {
    const result = buildOrder({
      id: 'order-1',
      storeId: 'A7K2M9',
      clientId: 'client-1',
      customerName: 'Anto',
      table: 2,
      items: [
        { productId: 'pizza', quantity: 2 },
        { productId: 'leche', quantity: 1 },
      ],
      products: SEED_PRODUCTS,
      source: 'remote',
    })
    if (!result.ok) throw new Error('order could not be built')

    expect(orderMatchesItems(result.order, { pizza: 2, leche: 1 })).toBe(true)
    expect(orderMatchesItems(result.order, { pizza: 1, leche: 1 })).toBe(false)
    expect(orderMatchesItems(result.order, { pizza: 2, leche: 1, helado: 1 })).toBe(false)
    expect(orderMatchesItems(result.order, {})).toBe(false)
  })

  it('prices a cart from the current menu', () => {
    expect(orderTotalFromCart({ pizza: 2, leche: 1, missing: 4 }, SEED_PRODUCTS)).toBe(7)
    expect(orderTotalFromCart({}, SEED_PRODUCTS)).toBe(0)
  })
})
