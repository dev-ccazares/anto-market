import { useCustomerStore } from '../stores/customerStore'
import { useOrdersStore } from '../stores/ordersStore'
import { isOpenOrder } from '../types/orders'

/**
 * True while the store or the customer still has an order in flight:
 * `pending_confirmation`, `received`, `preparing` or `ready`, plus anything
 * waiting in the customer outbox. Used to delay PWA reloads.
 */
export function useHasActiveOrders(): boolean {
  const storeHasOpenOrders = useOrdersStore((state) => state.orders.some(isOpenOrder))
  const customerHasOpenOrders = useCustomerStore(
    (state) => state.orders.some(isOpenOrder) || state.outboxCount > 0,
  )
  return storeHasOpenOrders || customerHasOpenOrders
}
