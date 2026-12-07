import { create } from 'zustand'
import type { Product } from '../types/catalog'
import type {
  ClientBinding,
  ClientConnectionStatus,
  ClientIdentity,
  StoreAvailability,
} from '../types/identity'
import type { Order, OrderStatus } from '../types/orders'
import { clientService } from '../services/connection/clientService'
import { buildOrder } from '../services/orders/orderLogic'
import {
  addToOutbox,
  getOutboxCount,
  listOrdersByClient,
  listOutbox,
  loadCart,
  loadMenuCache,
  markOutboxAttempt,
  removeFromOutbox,
  saveCart,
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
  table: number
}

interface CustomerState {
  identity: ClientIdentity
  binding: ClientBinding | null
  storeName: string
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
  updateProfile: (name: string, table: number) => void
  switchStore: () => void
  setConnectionStatus: (status: ClientConnectionStatus) => void
  setAvailability: (availability: StoreAvailability) => void
  setStoreName: (name: string) => void
  setMenu: (menu: Product[]) => void
  mergeServerOrders: (orders: Order[]) => void
  applyOrder: (order: Order) => void
  applyOrderStatus: (orderId: string, status: OrderStatus) => void
  applyOrderCancelled: (orderId: string) => void
  addToCart: (productId: string, delta?: number) => void
  setQuantity: (productId: string, quantity: number) => void
  clearCart: () => void
  sendCart: () => Promise<Order | null>
  resendOutbox: () => Promise<void>
  handleRejected: (reason: string) => void
  manualReconnect: () => void
  setError: (message: string | null) => void
}

function normalizeBinding(input: JoinInput, previous: ClientBinding | null): ClientBinding {
  const sameStore = previous?.storeId === input.storeId
  return {
    storeId: input.storeId,
    storeName:
      input.storeName?.trim() || (sameStore && previous ? previous.storeName : '') || 'Anto Market',
    name: input.name.trim().slice(0, 40) || 'Amiguito',
    table: Math.max(1, Math.min(99, Math.floor(input.table) || 1)),
    sessionId: sameStore ? previous.sessionId : null,
    joinedAt: sameStore ? previous.joinedAt : Date.now(),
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
  updateProfile: (name, table) => {
    const binding = get().binding
    if (!binding) return
    const next: ClientBinding = {
      ...binding,
      name: name.trim().slice(0, 40) || 'Amiguito',
      table: Math.max(1, Math.min(99, Math.floor(table) || 1)),
    }
    saveClientBinding(next)
    clientService.updateProfile(next.name, next.table)
    set({ binding: next, customerName: next.name, table: next.table })
  },
  switchStore: () => {
    clientService.stop()
    clearClientBinding()
    set({
      binding: null,
      storeName: 'Anto Market',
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
  setMenu: (menu) => {
    set({ menu })
    const binding = get().binding
    if (binding) void saveMenuCache(binding.storeId, menu)
  },
  mergeServerOrders: (serverOrders) => {
    const pending = get().orders.filter(
      (order) =>
        order.status === 'pending_confirmation' &&
        !serverOrders.some((server) => server.id === order.id),
    )
    const merged = [...serverOrders, ...pending].sort((a, b) => b.createdAt - a.createdAt)
    set({ orders: merged })
    void Promise.all(serverOrders.map((order) => saveOrder(order)))
  },
  applyOrder: (order) => {
    const orders = [order, ...get().orders.filter((existing) => existing.id !== order.id)].sort(
      (a, b) => b.createdAt - a.createdAt,
    )
    set({ orders })
    void saveOrder(order)
    if (order.status !== 'pending_confirmation') {
      void removeFromOutbox(order.id).then(() => {
        const binding = get().binding
        if (!binding) return
        void getOutboxCount(binding.storeId, get().identity.id).then((outboxCount) =>
          set({ outboxCount }),
        )
      })
    }
  },
  applyOrderStatus: (orderId, status) => {
    const orders = get().orders.map((order) =>
      order.id === orderId ? { ...order, status, updatedAt: Date.now() } : order,
    )
    set({ orders })
    const updated = orders.find((order) => order.id === orderId)
    if (updated) void saveOrder(updated)
    if (status !== 'pending_confirmation') {
      void removeFromOutbox(orderId).then(() => {
        const binding = get().binding
        if (!binding) return
        void getOutboxCount(binding.storeId, get().identity.id).then((outboxCount) =>
          set({ outboxCount }),
        )
      })
    }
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
  handleRejected: (reason) => {
    set({ connectionStatus: 'rejected', errorMessage: reason })
  },
  manualReconnect: () => {
    clientService.manualReconnect()
  },
  setError: (errorMessage) => set({ errorMessage }),
}))
