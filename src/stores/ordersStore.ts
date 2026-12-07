import { create } from 'zustand'
import type { OrderLine } from '../types/catalog'
import type { Order, OrderSource, OrderStatus, Sale } from '../types/orders'
import { buildOrder } from '../services/orders/orderLogic'
import { hostService } from '../services/connection/hostService'
import {
  getSalesSummary,
  listOrdersForStore,
  listSales,
  recordSale,
  saveOrder,
} from '../services/storage/repositories'
import { useCatalogStore } from './catalogStore'
import { useStoreStore } from './storeStore'

interface OrdersState {
  storeId: string
  orders: Order[]
  currentOrder: Order | null
  queue: Order[]
  sales: Sale[]
  summary: { count: number; total: number }
  loading: boolean
  load: (storeId: string) => Promise<void>
  addRemoteOrder: (order: Order) => void
  createLocalOrder: (items: OrderLine[], source: OrderSource) => Promise<Order | null>
  nextRemote: () => Promise<Order | null>
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<Order | null>
  completeCurrent: () => Promise<Order | null>
  cancelCurrent: () => Promise<void>
  clearCurrent: () => void
  refresh: () => Promise<void>
}

function upsert(orders: Order[], order: Order): Order[] {
  return [order, ...orders.filter((item) => item.id !== order.id)].sort(
    (a, b) => b.createdAt - a.createdAt,
  )
}

function remoteQueue(orders: Order[], currentId: string | null): Order[] {
  return orders
    .filter(
      (order) =>
        order.source === 'remote' &&
        order.status === 'received' &&
        order.id !== currentId,
    )
    .sort((a, b) => a.createdAt - b.createdAt)
}

// Guards against double taps before React re-renders a disabled button.
let creatingLocal = false
let advancingQueue = false
let completingCurrent = false

export const useOrdersStore = create<OrdersState>((set, get) => ({
  storeId: '',
  orders: [],
  currentOrder: null,
  queue: [],
  sales: [],
  summary: { count: 0, total: 0 },
  loading: false,
  load: async (storeId) => {
    if (!storeId) return
    set({ loading: true })
    const [orders, sales, summary] = await Promise.all([
      listOrdersForStore(storeId),
      listSales(storeId),
      getSalesSummary(storeId),
    ])
    const active =
      orders.find((order) => order.status === 'preparing' || order.status === 'ready') ??
      orders.find((order) => order.source !== 'remote' && order.status === 'received') ??
      null
    set({
      storeId,
      orders,
      sales,
      summary,
      currentOrder: active,
      queue: remoteQueue(orders, active?.id ?? null),
      loading: false,
    })
  },
  addRemoteOrder: (order) => {
    const orders = upsert(get().orders, order)
    const currentOrder = get().currentOrder
    set({ orders, queue: remoteQueue(orders, currentOrder?.id ?? null) })
  },
  createLocalOrder: async (items, source) => {
    if (get().currentOrder || creatingLocal) return null
    creatingLocal = true
    try {
      const { identity } = useStoreStore.getState()
      const products = useCatalogStore.getState().products
      const result = buildOrder({
        storeId: identity.id,
        clientId: null,
        customerName: source === 'manual' ? 'Mi pedido' : 'Cliente sorpresa',
        table: null,
        items,
        products,
        source,
        status: 'received',
      })
      if (!result.ok) return null
      await saveOrder(result.order)
      set({
        orders: upsert(get().orders, result.order),
        currentOrder: result.order,
      })
      return result.order
    } finally {
      creatingLocal = false
    }
  },
  nextRemote: async () => {
    if (get().currentOrder || advancingQueue) return null
    const order = get().queue[0]
    if (!order) return null
    advancingQueue = true
    try {
      const updated: Order = { ...order, status: 'preparing', updatedAt: Date.now() }
      await saveOrder(updated)
      hostService.sendOrderUpdate(updated)
      set({
        orders: upsert(get().orders, updated),
        currentOrder: updated,
        queue: get().queue.filter((item) => item.id !== updated.id),
      })
      return updated
    } finally {
      advancingQueue = false
    }
  },
  updateOrderStatus: async (orderId, status) => {
    const order = get().orders.find((item) => item.id === orderId)
    if (!order) return null
    const updated: Order = { ...order, status, updatedAt: Date.now() }
    await saveOrder(updated)
    hostService.sendOrderUpdate(updated)
    const currentOrder = get().currentOrder
    set({
      orders: upsert(get().orders, updated),
      currentOrder: currentOrder?.id === orderId ? updated : currentOrder,
      queue: get().queue.filter((item) => item.id !== orderId),
    })
    return updated
  },
  completeCurrent: async () => {
    const current = get().currentOrder
    if (!current || completingCurrent) return null
    completingCurrent = true
    try {
      const delivered: Order = { ...current, status: 'delivered', updatedAt: Date.now() }
      await saveOrder(delivered)
      const sale = await recordSale(delivered)
      hostService.sendOrderUpdate(delivered)
      const summary = await getSalesSummary(delivered.storeId)
      set({
        orders: upsert(get().orders, delivered),
        currentOrder: null,
        sales: [sale, ...get().sales],
        summary,
      })
      return delivered
    } finally {
      completingCurrent = false
    }
  },
  cancelCurrent: async () => {
    const current = get().currentOrder
    if (!current) return
    const cancelled: Order = { ...current, status: 'cancelled', updatedAt: Date.now() }
    await saveOrder(cancelled)
    hostService.sendOrderUpdate(cancelled)
    set({
      orders: upsert(get().orders, cancelled),
      currentOrder: null,
    })
  },
  clearCurrent: () => set({ currentOrder: null }),
  refresh: async () => {
    const storeId = get().storeId
    if (!storeId) return
    const [sales, summary] = await Promise.all([listSales(storeId), getSalesSummary(storeId)])
    set({ sales, summary })
  },
}))
