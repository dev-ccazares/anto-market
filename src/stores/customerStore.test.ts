import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { SEED_PRODUCTS } from '../data/products'
import { clientService } from '../services/connection/clientService'
import { buildOrder } from '../services/orders/orderLogic'
import { db, initializeDatabase } from '../services/storage/db'
import { saveOrder } from '../services/storage/repositories'
import { getClientBinding } from '../services/storage/identity'
import { OPEN_ORDER_STATUSES, type OrderStatus } from '../types/orders'
import { useAppStore } from './appStore'
import { useCustomerStore } from './customerStore'

vi.mock('../services/connection/clientService', () => ({
  clientService: { sendOrder: vi.fn(() => true), stop: vi.fn() },
}))

beforeAll(initializeDatabase)

beforeEach(async () => {
  await Promise.all([db.orders.clear(), db.carts.clear(), db.outbox.clear()])
  vi.clearAllMocks()
  window.localStorage.clear()
  useAppStore.setState({ theme: 'girl' })
  useCustomerStore.setState({
    ...useCustomerStore.getInitialState(),
    binding: {
      storeId: 'A7K2M9',
      storeName: 'Anto Market',
      name: 'Luna',
      table: 1,
      sessionId: 'session-1',
      joinedAt: Date.now(),
    },
    connectionStatus: 'connected',
    availability: { open: true, reason: null, updatedAt: Date.now() },
    menu: [...SEED_PRODUCTS],
    cart: { pizza: 1 },
  })
})

describe('store profile on the customer device', () => {
  it('persists the store theme without changing the customer theme', async () => {
    useCustomerStore.getState().setStoreName('Café de Leo')
    useCustomerStore.getState().setStoreTheme('boy')
    expect(getClientBinding()?.storeTheme).toBe('boy')
    expect(getClientBinding()?.storeName).toBe('Café de Leo')
    expect(useAppStore.getState().theme).toBe('girl')

    useCustomerStore.setState({ storeTheme: null, binding: null })
    await useCustomerStore.getState().initialize()
    expect(useCustomerStore.getState().storeTheme).toBe('boy')
    expect(useCustomerStore.getState().storeName).toBe('Café de Leo')
  })

  it('keeps the theme when rejoining the same store', async () => {
    useCustomerStore.getState().setStoreTheme('boy')
    await useCustomerStore.getState().joinStore({ storeId: 'A7K2M9', name: 'Luna' })
    expect(useCustomerStore.getState().storeTheme).toBe('boy')
    expect(getClientBinding()?.storeTheme).toBe('boy')
  })

  it('does not reuse the previous store theme when joining another store', async () => {
    useCustomerStore.getState().setStoreTheme('boy')
    await useCustomerStore.getState().joinStore({ storeId: 'B7K2M9', name: 'Luna' })
    expect(useCustomerStore.getState().storeTheme).toBeNull()
    expect(getClientBinding()?.storeTheme).toBeUndefined()
  })

  it('clears the store theme when leaving a store', () => {
    useCustomerStore.getState().setStoreTheme('boy')
    useCustomerStore.getState().switchStore()
    expect(useCustomerStore.getState().storeTheme).toBeNull()
    expect(getClientBinding()).toBeNull()
    expect(useAppStore.getState().theme).toBe('girl')
  })
})

function existingOrder(status: OrderStatus) {
  const result = buildOrder({
    id: 'existing-order',
    storeId: 'A7K2M9',
    clientId: useCustomerStore.getState().identity.id,
    customerName: 'Luna',
    table: 1,
    items: [{ productId: 'leche', quantity: 1 }],
    products: SEED_PRODUCTS,
    source: 'remote',
    status,
  })
  if (!result.ok) throw new Error('Could not build test order')
  return result.order
}

describe('customer order limit', () => {
  it.each(OPEN_ORDER_STATUSES)('blocks another order while %s and keeps the cart', async (status) => {
    const order = existingOrder(status)
    await saveOrder(order)

    // The persistence guard also restores a missing UI snapshot after reconnect.
    expect(await useCustomerStore.getState().sendCart()).toBeNull()
    expect(useCustomerStore.getState().orders).toEqual([order])
    expect(useCustomerStore.getState().cart).toEqual({ pizza: 1 })
    expect(clientService.sendOrder).not.toHaveBeenCalled()
    expect(await db.orders.count()).toBe(1)
  })

  it.each(['delivered', 'cancelled', 'rejected'] as const)(
    'allows another order after %s',
    async (status) => {
      await saveOrder(existingOrder(status))
      const order = await useCustomerStore.getState().sendCart()
      expect(order?.status).toBe('pending_confirmation')
      expect(clientService.sendOrder).toHaveBeenCalledOnce()
      expect(useCustomerStore.getState().cart).toEqual({})
      expect(await db.orders.count()).toBe(2)
    },
  )
})
