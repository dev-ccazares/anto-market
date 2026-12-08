const STORE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const STORE_CODE_LENGTH = 6
export const STORE_PEER_NAMESPACE = 'anto-market-v1-'

export function randomStoreCode(length = STORE_CODE_LENGTH): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => STORE_CODE_ALPHABET[byte % STORE_CODE_ALPHABET.length]).join('')
}

export function normalizeStoreCode(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, STORE_CODE_LENGTH)
}

export function isValidStoreCode(value: string): boolean {
  return new RegExp(`^[${STORE_CODE_ALPHABET}]{${STORE_CODE_LENGTH}}$`).test(value)
}

export function storePeerId(storeId: string): string {
  return `${STORE_PEER_NAMESPACE}${storeId}`
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function generateToken(bytes = 32): string {
  const buffer = new Uint8Array(bytes)
  crypto.getRandomValues(buffer)
  return Array.from(buffer, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function storeUrl(storeId: string): string {
  if (typeof window === 'undefined') return `?store=${storeId}`
  const url = new URL(window.location.href)
  url.search = ''
  url.hash = ''
  url.searchParams.set('store', storeId)
  return url.toString()
}

/** Accepts a 6-character code, a full store URL or a pasted link. */
export function parseStoreCodeInput(value: string): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  try {
    const url = new URL(trimmed)
    const param = url.searchParams.get('store')
    if (param) {
      const code = normalizeStoreCode(param)
      return isValidStoreCode(code) ? code : null
    }
  } catch {
    // Not a URL; fall through to the plain code parser.
  }
  const code = normalizeStoreCode(trimmed)
  return isValidStoreCode(code) ? code : null
}

export function readStoreParam(): string | null {
  if (typeof window === 'undefined') return null
  const value = new URLSearchParams(window.location.search).get('store')
  if (!value) return null
  const code = normalizeStoreCode(value)
  return isValidStoreCode(code) ? code : null
}

export function clearStoreParam(): void {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('store')) return
    url.searchParams.delete('store')
    window.history.replaceState({}, '', url.pathname + url.search + url.hash)
  } catch {
    // A failed URL cleanup must never block switching or joining a store.
  }
}

export function sessionKey(storeId: string, clientId: string): string {
  return `${storeId}:${clientId}`
}

export function cartKey(storeId: string, clientId: string): string {
  return `${storeId}:${clientId}`
}
