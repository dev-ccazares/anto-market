/** Default name used when the customer does not type one. */
export const DEFAULT_CUSTOMER_NAME = 'Amiguito'

export function hasCustomerName(name: string | null | undefined): boolean {
  const clean = (name ?? '').trim()
  return clean.length > 0 && clean.toLowerCase() !== DEFAULT_CUSTOMER_NAME.toLowerCase()
}

/**
 * How the store names a customer out loud: "Mesa 2 Papi" when they typed a
 * name, or just "Mesa 4" when they did not.
 */
export function customerLabel(input: {
  table?: number | null
  customerName?: string | null
  name?: string | null
}): string {
  const table = input.table ?? null
  const name = (input.customerName ?? input.name ?? '').trim()
  const named = hasCustomerName(name)
  if (table) return named ? `Mesa ${table} ${name}` : `Mesa ${table}`
  return named ? name : 'Un cliente'
}
