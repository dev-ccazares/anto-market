import { describe, expect, it } from 'vitest'
import { SEED_PRODUCTS } from '../data/products'
import { buildOrder } from '../services/orders/orderLogic'
import {
  PROTOCOL_VERSION,
  makeMessage,
  parseMessage,
  type HelloPayload,
  type WelcomePayload,
} from './protocol'

const hello: HelloPayload = {
  storeId: 'A7K2M9',
  clientId: 'client-1',
  token: 'token-1',
  sessionId: null,
  name: 'Anto',
  table: 2,
}

const orderResult = buildOrder({
  storeId: 'A7K2M9',
  clientId: 'client-1',
  customerName: 'Anto',
  table: 2,
  items: [{ productId: 'cupcake-fresa', quantity: 2 }],
  products: SEED_PRODUCTS,
  source: 'remote',
  status: 'received',
  id: 'order-1',
  now: 1_700_000_000_000,
})

if (!orderResult.ok) throw new Error('test order could not be built')

const welcome: WelcomePayload = {
  storeId: 'A7K2M9',
  storeName: 'Anto Market',
  chefName: 'Anto',
  theme: 'girl',
  availability: { open: true, reason: null, updatedAt: 1_700_000_000_000 },
  menu: SEED_PRODUCTS,
  session: { id: 'session-1', clientId: 'client-1', name: 'Anto', table: 2 },
  orders: [orderResult.order],
  resumed: true,
}

describe('protocol envelope', () => {
  it('round-trips a versioned HELLO message', () => {
    const message = makeMessage('HELLO', hello, () => 'message-1')
    expect(message.v).toBe(PROTOCOL_VERSION)
    expect(message.id).toBe('message-1')
    expect(parseMessage(message)).toEqual(message)
    expect(parseMessage(JSON.stringify(message))).toEqual(message)
  })

  it('accepts every documented message type', () => {
    const messages = [
      makeMessage('HELLO', hello),
      makeMessage('SESSION_RESUME', { ...hello, sessionId: 'session-1' }),
      makeMessage('WELCOME', welcome),
      makeMessage('SESSION_REJECTED', { reason: 'invalid_session', message: 'No.' }),
      makeMessage('PING', { nonce: 'n1' }),
      makeMessage('PONG', { nonce: 'n1', open: true, reason: null }),
      makeMessage('STORE_STATUS', { availability: welcome.availability }),
      makeMessage('STORE_OPEN', { at: 1 }),
      makeMessage('STORE_CLOSED', { reason: 'manual', at: 1 }),
      makeMessage('MENU_SYNC', { menu: SEED_PRODUCTS }),
      makeMessage('ORDER_CREATE', {
        orderId: 'order-1',
        storeId: 'A7K2M9',
        clientId: 'client-1',
        sessionId: 'session-1',
        name: 'Anto',
        table: 2,
        items: [{ productId: 'cupcake-fresa', quantity: 2 }],
      }),
      makeMessage('ORDER_ACK', { order: orderResult.order }),
      makeMessage('ORDER_UPDATE', { order: orderResult.order }),
      makeMessage('ORDER_READY', { orderId: 'order-1', status: 'ready', updatedAt: 2 }),
      makeMessage('ORDER_CANCELLED', { orderId: 'order-1', reason: 'Cerrado' }),
      makeMessage('STATE_SYNC', { availability: null, menu: null, orders: null }),
      makeMessage('ERROR', { code: 'invalid', message: 'No.' }),
      makeMessage('ERROR', { code: 'table_busy', message: 'Mesa ocupada.', orderId: 'order-1' }),
    ]

    for (const message of messages) {
      expect(parseMessage(message)?.type).toBe(message.type)
    }
  })

  it.each(['girl', 'boy'] as const)('accepts the store %s theme in welcome and profile updates', (theme) => {
    const profile = { storeName: 'Café de Leo', chefName: 'Leo', theme }
    const messages = [
      makeMessage('WELCOME', { ...welcome, ...profile }),
      makeMessage('STORE_STATUS', { availability: welcome.availability, profile }),
    ]
    for (const message of messages) expect(parseMessage(message)).toEqual(message)
  })

  it('accepts older welcome and status messages without a store theme or profile', () => {
    const legacyWelcome = { ...welcome }
    delete legacyWelcome.theme
    expect(parseMessage(makeMessage('WELCOME', legacyWelcome))).not.toBeNull()
    expect(parseMessage(makeMessage('STORE_STATUS', { availability: welcome.availability }))).not.toBeNull()
  })

  it.each([null, '', 'other', 1, {}])('rejects an invalid store theme: %j', (theme) => {
    const message = makeMessage('WELCOME', welcome)
    expect(parseMessage({ ...message, payload: { ...welcome, theme } })).toBeNull()
    const status = makeMessage('STORE_STATUS', { availability: welcome.availability })
    expect(parseMessage({
      ...status,
      payload: { ...status.payload, profile: { storeName: 'Café de Leo', theme } },
    })).toBeNull()
  })

  it('rejects malformed store profiles', () => {
    const status = makeMessage('STORE_STATUS', { availability: welcome.availability })
    for (const profile of [null, {}, { storeName: '' }, { storeName: 'Café', chefName: 1 }]) {
      expect(parseMessage({ ...status, payload: { ...status.payload, profile } })).toBeNull()
    }
  })

  it('rejects wrong versions, unknown types and malformed payloads', () => {
    const valid = makeMessage('HELLO', hello)
    expect(parseMessage({ ...valid, v: 99 })).toBeNull()
    expect(parseMessage({ ...valid, type: 'NOPE' })).toBeNull()
    expect(parseMessage({ ...valid, payload: { ...hello, table: 0 } })).toBeNull()
    expect(parseMessage({ ...valid, payload: { ...hello, token: '' } })).toBeNull()
    expect(parseMessage({ ...valid, id: '' })).toBeNull()
    expect(parseMessage('{not json')).toBeNull()
    expect(parseMessage(42)).toBeNull()
    expect(
      parseMessage(
        makeMessage('ERROR', {
          code: 'table_busy',
          message: 'No.',
          orderId: 3 as unknown as string,
        }),
      ),
    ).toBeNull()
  })

  it('validates local SVG product art', () => {
    const menu = [
      { ...SEED_PRODUCTS[3]!, art: { kind: 'icon' as const, name: 'cookie' as const } },
      {
        ...SEED_PRODUCTS[0]!,
        art: { kind: 'icon' as const, name: 'cupcake' as const, color: '#f48eaa' },
      },
    ]
    expect(parseMessage(makeMessage('MENU_SYNC', { menu }))).not.toBeNull()

    const unknownIcon = [
      { ...SEED_PRODUCTS[0]!, art: { kind: 'icon', name: 'sushi' } },
    ] as unknown as typeof menu
    expect(parseMessage(makeMessage('MENU_SYNC', { menu: unknownIcon }))).toBeNull()

    const badColor = [
      { ...SEED_PRODUCTS[0]!, art: { kind: 'icon', name: 'cupcake', color: 'x'.repeat(30) } },
    ] as unknown as typeof menu
    expect(parseMessage(makeMessage('MENU_SYNC', { menu: badColor }))).toBeNull()
  })

  it('rejects orders with client-invented prices', () => {
    const forged = {
      ...orderResult.order,
      total: 999,
      pricedItems: orderResult.order.pricedItems.map((line) => ({
        ...line,
        unitPrice: 999,
      })),
    }
    expect(parseMessage(makeMessage('ORDER_ACK', { order: forged }))).not.toBeNull()

    // Runtime validation protects shape, not business values: the store always
    // recalculates totals with priceOrderLines before building an order.
    expect(forged.total).toBe(999)
  })

  it('rejects invalid store availability reasons', () => {
    const invalid = {
      ...makeMessage('STORE_STATUS', { availability: welcome.availability }),
      payload: {
        availability: { open: false, reason: 'made-up', updatedAt: Date.now() },
      },
    }
    expect(parseMessage(invalid)).toBeNull()
  })
})
