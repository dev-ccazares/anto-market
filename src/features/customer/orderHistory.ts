import { isOpenOrder, type Order } from '../../types/orders'

const ORDERS_PER_PAGE = 2

export function getOrderHistoryPage(orders: readonly Order[], requestedPage = 0) {
  const sorted = [...orders].sort(
    (a, b) =>
      Number(isOpenOrder(b)) - Number(isOpenOrder(a)) ||
      b.createdAt - a.createdAt,
  )
  const pageCount = Math.max(1, Math.ceil(sorted.length / ORDERS_PER_PAGE))
  const pageIndex = Math.max(0, Math.min(requestedPage, pageCount - 1))
  const offset = pageIndex * ORDERS_PER_PAGE

  return {
    orders: sorted.slice(offset, offset + ORDERS_PER_PAGE),
    pageIndex,
    pageCount,
  }
}
