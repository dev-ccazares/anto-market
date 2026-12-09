const memoryFallback = new Map<string, string>()

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function readString(key: string): string | null {
  const storage = getStorage()
  if (!storage) return memoryFallback.get(key) ?? null
  try {
    return storage.getItem(key)
  } catch {
    return memoryFallback.get(key) ?? null
  }
}

export function writeString(key: string, value: string): void {
  const storage = getStorage()
  if (!storage) {
    memoryFallback.set(key, value)
    return
  }
  try {
    storage.setItem(key, value)
  } catch {
    memoryFallback.set(key, value)
  }
}

export function removeKey(key: string): void {
  const storage = getStorage()
  memoryFallback.delete(key)
  try {
    storage?.removeItem(key)
  } catch {
    // Ignore quota / privacy mode errors.
  }
}

export function readJson<T>(key: string): T | null {
  const raw = readString(key)
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export function writeJson(key: string, value: unknown): void {
  writeString(key, JSON.stringify(value))
}

export const STORAGE_KEYS = {
  storeId: 'antomarket.v1.store.id',
  storeName: 'antomarket.v1.store.name',
  storeChefName: 'antomarket.v1.store.chefName',
  storeOpen: 'antomarket.v1.store.open',
  storeCreatedAt: 'antomarket.v1.store.createdAt',
  clientIdentity: 'antomarket.v1.client.identity',
  clientBinding: 'antomarket.v1.client.binding',
  soundEnabled: 'antomarket.v1.ui.sound',
  theme: 'antomarket.v1.ui.theme',
  installDismissed: 'antomarket.v1.ui.installDismissed',
} as const
