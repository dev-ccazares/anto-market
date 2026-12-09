import { create } from 'zustand'
import { DEFAULT_CHEF_NAME } from '../data/products'
import type { Product } from '../types/catalog'
import type {
  ClientBinding,
  ClientConnectionStatus,
  ClientIdentity,
  StoreAvailability,
} from '../types/identity'
import { isOpenOrder, type Order, type OrderStatus } from '../types/orders'
import { clientService } from '../services/connection/clientService'
import { buildOrder } from '../services/orders/orderLogic'
import {
  addToOutbox,
  findOpenOrderForClient,
  getOutboxCount,
  listOrdersByClient,
  listOutbox,
  loadCart,
  loadMenuCache,
  markOutboxAttempt,
  removeFromOutbox,
  saveCart,
  saveCustomerOrder,
  saveMenuCache,
  saveOrder,
} from '../services/storage/repositories'
import {
  clearClientBinding,
  getClientBinding,
  getClientIdentity,
  saveClientBinding,
} from '../services/storage/identity'
import { listProducts } from '../services/storage/repositories'

interface JoinInput {
  storeId: string
  storeName?: string
  name: string
  /** The store assigns the real table on WELCOME; this is only a local hint. */
  table?: number
}

interface CustomerState {
  identity: ClientIdentity
  binding: ClientBinding | null
  storeName: string
  chefName: string
  storeTheme: 'girl' | 'boy' | null
  connectionStatus: ClientConnectionStatus
  availability: StoreAvailability
  menu: Product[]
  cart: Record<string, number>
  orders: Order[]
  outboxCount: number
  sessionId: string | null
  customerName: string
  table: number
  errorMessage: string | null
  initialized: boolean
  initialize: () => Promise<void>
  joinStore: (input: JoinInput) => Promise<void>
  updateProfile: (name: string) => void
  switchStore: () => void
  setConnectionStatus: (status: ClientConnectionStatus) => void
  setAvailability: (availability: StoreAvailability) => void
  setStoreName: (name: string) => void
  setChefName: (chefName: string) => void
  setStoreTheme: (theme: 'girl' | 'boy' | null) => void
  setMenu: (menu: Product[]) => void
  mergeServerOrders: (orders: Order[]) => Promise<void>
  applyOrder: (order: Order) => Promise<void>
  applyOrderStatus: (orderId: string, status: OrderStatus) => void
  applyOrderCancelled: (orderId: string) => void
  addToCart: (productId: string, delta?: number) => void
  setQuantity: (productId: string, quantity: number) => void
  clearCart: () => void
  sendCart: () => Promise<Order | null>
  resendOutbox: () => Promise<void>
  rejectBusyOrder: (orderId: string, reason: string) => Promise<void>
  handleRejected: (reason: string) => void
  manualReconnect: () => void
  setError: (message: string | null) => void
}

function normalizeBinding(input: JoinInput, previous: ClientBinding | null): ClientBinding {
  const sameStore = previous?.storeId === input.storeId
  const hintedTable = input.table ?? (sameStore && previous ? previous.table : 1)
  return {
    storeId: input.storeId,
    storeName:
      input.storeName?.trim() || (sameStore && previous ? previous.storeName : '') || 'Anto Market',
    name: input.name.trim().slice(0, 40) || 'Amiguito',
    table: Math.max(1, Math.min(99, Math.floor(hintedTable) || 1)),
    sessionId: sameStore ? previous.sessionId : null,
    joinedAt: sameStore ? previous.joinedAt : Date.now(),
    storeTheme: sameStore ? previous.storeTheme : undefined,
  }
}

async function hydrateCustomer(
  storeId: string,
  clientId: string,
): Promise<{
  menu: Product[]
  cart: Record<string, number>
  orders: Order[]
  outboxCount: number
}> {
  const [cachedMenu, localProducts, cart, orders, outboxCount] = await Promise.all([
    loadMenuCache(storeId),
    listProducts(),
    loadCart(storeId, clientId),
    listOrdersByClient(storeId, clientId),
    getOutboxCount(storeId, clientId),
  ])
  return {
    menu: cachedMenu ?? localProducts,
    cart,
    orders,
    outboxCount,
  }
}

const initialIdentity = getClientIdentity()
let sendingCart = false

export const useCustomerStore = create<CustomerState>((set, get) => ({
  identity: initialIdentity,
  binding: null,
  storeName: 'Anto Market',
  chefName: DEFAULT_CHEF_NAME,
  storeTheme: null,
  connectionStatus: 'idle',
  availability: { open: false, reason: 'unknown', updatedAt: Date.now() },
  menu: [],
  cart: {},
  orders: [],
  outboxCount: 0,
  sessionId: null,
  customerName: 'Amiguito',
  table: 1,
  errorMessage: null,
  initialized: false,
  initialize: async () => {
    const identity = getClientIdentity()
    const binding = getClientBinding()
    if (!binding) {
      set({ identity, initialized: true })
      return
    }
    const hydrated = await hydrateCustomer(binding.storeId, identity.id)
    set({
      identity,
      binding,
      storeName: binding.storeName,
      storeTheme: binding.storeTheme ?? null,
      menu: hydrated.menu,
      cart: hydrated.cart,
      orders: hydrated.orders,
      outboxCount: hydrated.outboxCount,
      sessionId: binding.sessionId,
      customerName: binding.name,
      table: binding.table,
      initialized: true,
    })
  },
  joinStore: async (input) => {
    const identity = get().identity
    const binding = normalizeBinding(input, get().binding)
    saveClientBinding(binding)
    const hydrated = await hydrateCustomer(binding.storeId, identity.id)
    set({
      binding,
      storeName: binding.storeName,
      storeTheme: binding.storeTheme ?? null,
      menu: hydrated.menu,
      cart: hydrated.cart,
      orders: hydrated.orders,
      outboxCount: hydrated.outboxCount,
      sessionId: binding.sessionId,
      customerName: binding.name,
      table: binding.table,
      errorMessage: null,
      connectionStatus: 'connecting',
    })
  },
  updateProfile: (name) => {
    const binding = get().binding
    if (!binding) return
    const next: ClientBinding = {
      ...binding,
      name: name.trim().slice(0, 40) || 'Amiguito',
    }
    saveClientBinding(next)
    clientService.updateProfile(next.name, next.table)
    set({ binding: next, customerName: next.name })
  },
  switchStore: () => {
    clientService.stop()
    clearClientBinding()
    set({
      binding: null,
      storeName: 'Anto Market',
      chefName: DEFAULT_CHEF_NAME,
      storeTheme: null,
      connectionStatus: 'idle',
      availability: { open: false, reason: 'unknown', updatedAt: Date.now() },
      cart: {},
      orders: [],
      outboxCount: 0,
      sessionId: null,
      errorMessage: null,
    })
  },
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setAvailability: (availability) => set({ availability }),
  setStoreName: (storeName) => {
    const binding = get().binding
    set({ storeName })
    if (binding && binding.storeName !== storeName) {
      const next = { ...binding, storeName }
      saveClientBinding(next)
      set({ binding: next })
    }
  },
  setChefName: (chefName) => {
    set({ chefName: chefName.trim() || DEFAULT_CHEF_NAME })
  },
  setStoreTheme: (storeTheme) => {
    const binding = get().binding
    set({ storeTheme })
    if (binding && binding.storeTheme !== (storeTheme ?? undefined)) {
      const next = { ...binding, storeTheme: storeTheme ?? undefined }
      saveClientBinding(next)
      set({ binding: next })
    }
  },
  setMenu: (menu) => {
    set({ menu })
    const binding = get().binding
    if (binding) void saveMenuCache(binding.storeId, menu)
  },
  mergeServerOrders: async (serverOrders) => {
    const { binding, identity } = get()
    if (!binding) return
    const results = await Promise.all(serverOrders.map(order => saveCustomerOrder(binding.storeId, identity.id, order)))
    if (get().binding?.storeId !== binding.storeId) return
    const accepted = serverOrders.filter((_, i) => results[i])
    const pending = get().orders.filter(
      (order) =>
        order.status === 'pending_confirmation' &&
        !accepted.some((server) => server.id === order.id),
    )
    const merged = [...accepted, ...pending].sort((a, b) => b.createdAt - a.createdAt)
    set({ orders: merged })
    const outboxCount = await getOutboxCount(binding.storeId, identity.id)
    if (get().binding?.storeId === binding.storeId) set({ outboxCount })
  },
  applyOrder: async (order) => {
    const { binding, identity } = get()
    if (!binding || !await saveCustomerOrder(binding.storeId, identity.id, order)) return
    if (get().binding?.storeId !== binding.storeId) return
    const orders = [order, ...get().orders.filter((existing) => existing.id !== order.id)].sort(
      (a, b) => b.createdAt - a.createdAt,
    )
    set({ orders })
    if (order.status !== 'pending_confirmation') {
      const outboxCount = await getOutboxCount(binding.storeId, identity.id)
      if (get().binding?.storeId === binding.storeId) set({ outboxCount })
    }
  },
  applyOrderStatus: (orderId, status) => {
    const current = get().orders.find(order => order.id === orderId)
    if (current) void get().applyOrder({ ...current, status, updatedAt: Date.now() })
  },
  applyOrderCancelled: (orderId) => {
    get().applyOrderStatus(orderId, 'cancelled')
  },
  addToCart: (productId, delta = 1) => {
    const { menu, cart, binding } = get()
    const product = menu.find((item) => item.id === productId)
    if (!product?.available) return
    const current = cart[productId] ?? 0
    const next = Math.max(0, Math.min(3, current + delta))
    const nextCart = { ...cart }
    if (next === 0) delete nextCart[productId]
    else nextCart[productId] = next
    set({ cart: nextCart })
    if (binding) void saveCart(binding.storeId, get().identity.id, nextCart)
  },
  setQuantity: (productId, quantity) => {
    const { cart, binding } = get()
    const next = Math.max(0, Math.min(3, Math.floor(quantity) || 0))
    const nextCart = { ...cart }
    if (next === 0) delete nextCart[productId]
    else nextCart[productId] = next
    set({ cart: nextCart })
    if (binding) void saveCart(binding.storeId, get().identity.id, nextCart)
  },
  clearCart: () => {
    const binding = get().binding
    set({ cart: {} })
    if (binding) void saveCart(binding.storeId, get().identity.id, {})
  },
  sendCart: async () => {
    const { binding, identity, menu, cart, availability } = get()
    if (!binding || sendingCart) return null
    if (!availability.open) {
      set({ errorMessage: 'La tienda está cerrada. Guardamos tu carrito.' })
      return null
    }
    const items = Object.entries(cart).map(([productId, quantity]) => ({
      productId,
      quantity,
    }))
    if (items.length === 0) return null
    sendingCart = true
    try {
      // One order per table: a customer cannot send a second order while the
      // previous one is still pending, received, preparing or ready.
      const openOrder = await findOpenOrderForClient(binding.storeId, identity.id)
      if (openOrder) {
        // Keep the UI's disabled button and inline notice in sync with storage.
        await get().applyOrder(openOrder)
        return null
      }
      const result = buildOrder({
        storeId: binding.storeId,
        clientId: identity.id,
        customerName: binding.name,
        table: binding.table,
        items,
        products: menu,
        source: 'remote',
        status: 'pending_confirmation',
      })
      if (!result.ok) {
        set({ errorMessage: result.reason })
        return null
      }
      const order = result.order
      // Persist before sending: a reload must not lose a confirmed order.
      await saveOrder(order)
      await addToOutbox(binding.storeId, identity.id, order.id)
      await saveCart(binding.storeId, identity.id, {})
      set({
        orders: [order, ...get().orders],
        cart: {},
        outboxCount: get().outboxCount + 1,
        errorMessage: null,
      })
      const sent = clientService.sendOrder(order)
      if (!sent) {
        set({
          errorMessage:
            'No pudimos enviar el pedido ahora. Guardamos todo y lo reintentaremos al reconectar.',
        })
      }
      return order
    } finally {
      sendingCart = false
    }
  },
  resendOutbox: async () => {
    const { binding, identity } = get()
    if (!binding) return
    const records = await listOutbox(binding.storeId, identity.id)
    for (const record of records) {
      const order = get().orders.find((item) => item.id === record.orderId)
      if (!order || order.status !== 'pending_confirmation') {
        await removeFromOutbox(record.orderId)
        continue
      }
      const sent = clientService.sendOrder(order)
      if (sent) await markOutboxAttempt(record.orderId)
    }
    const outboxCount = await getOutboxCount(binding.storeId, identity.id)
    set({ outboxCount })
  },
  rejectBusyOrder: async (orderId, reason) => {
    const { binding, identity } = get()
    const order = get().orders.find((item) => item.id === orderId)
    if (!binding || !order) return
    await get().applyOrder({ ...order, status: 'rejected', updatedAt: Date.now() })
    // Give the customer their items back so they can retry once the table is
    // free instead of losing the cart they already chose.
    const restored = { ...get().cart }
    for (const item of order.items) {
      const current = restored[item.productId] ?? 0
      restored[item.productId] = Math.min(3, Math.max(current, item.quantity))
    }
    await saveCart(binding.storeId, identity.id, restored)
    set({ cart: restored, errorMessage: get().orders.some(isOpenOrder) ? null : reason })
  },
  handleRejected: (reason) => {
    set({ connectionStatus: 'rejected', errorMessage: reason })
  },
  manualReconnect: () => {
    clientService.manualReconnect()
  },
  setError: (errorMessage) => set({ errorMessage }),
}))
