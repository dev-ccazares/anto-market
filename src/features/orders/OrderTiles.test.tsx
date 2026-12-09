import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SEED_PRODUCTS } from '../../data/products'
import { buildOrder } from '../../services/orders/orderLogic'
import { OrderTiles } from './OrderTiles'

const order = (() => {
  const result = buildOrder({
    id: 'order-tiles',
    storeId: 'A7K2M9',
    clientId: 'client-1',
    customerName: 'Luna',
    table: 1,
    items: SEED_PRODUCTS.slice(0, 4).map((product) => ({
      productId: product.id,
      quantity: 1,
    })),
    products: SEED_PRODUCTS,
    source: 'remote',
    status: 'received',
  })
  if (!result.ok) throw new Error('Could not build test order')
  return result.order
})()

describe('order tiles', () => {
  it('shows every product without an expander on the store side', () => {
    const html = renderToStaticMarkup(<OrderTiles order={order} expandable={false} />)

    expect(html.match(/min-w-\[92px\]/g)).toHaveLength(4)
    expect(html).not.toContain('<button')
  })

  it('keeps the expander for the customer history', () => {
    const html = renderToStaticMarkup(<OrderTiles order={order} />)

    expect(html.match(/min-w-\[92px\]/g)).toHaveLength(3)
    expect(html).toContain('Ver 1 más')
  })
})
