import { DEFAULT_CHEF_NAME, DEFAULT_STORE_NAME } from '../../data/products'
import type { ClientBinding, ClientIdentity, StoreIdentity } from '../../types/identity'
import { generateToken, generateUuid, isValidStoreCode, randomStoreCode } from '../../utils/ids'
import {
  STORAGE_KEYS,
  readJson,
  readString,
  removeKey,
  writeJson,
  writeString,
} from '../../utils/localStore'

function readChefName(): string {
  return readString(STORAGE_KEYS.storeChefName)?.trim().slice(0, 40) || DEFAULT_CHEF_NAME
}

function createStoreIdentity(id = randomStoreCode()): StoreIdentity {
  const now = Date.now()
  const identity: StoreIdentity = {
    id,
    name: readString(STORAGE_KEYS.storeName)?.trim() || DEFAULT_STORE_NAME,
    chefName: readChefName(),
    createdAt: Number(readString(STORAGE_KEYS.storeCreatedAt)) || now,
  }
  writeString(STORAGE_KEYS.storeId, identity.id)
  writeString(STORAGE_KEYS.storeName, identity.name)
  writeString(STORAGE_KEYS.storeChefName, identity.chefName)
  writeString(STORAGE_KEYS.storeCreatedAt, String(identity.createdAt))
  return identity
}

/**
 * The Store ID is permanent: it survives reloads, PWA restarts and offline
 * periods. It is only replaced through refreshStoreId() after adult confirmation.
 */
export function getStoreIdentity(): StoreIdentity {
  const storedId = readString(STORAGE_KEYS.storeId)
  if (storedId && isValidStoreCode(storedId)) {
    return {
      id: storedId,
      name: readString(STORAGE_KEYS.storeName)?.trim() || DEFAULT_STORE_NAME,
      chefName: readChefName(),
      createdAt: Number(readString(STORAGE_KEYS.storeCreatedAt)) || Date.now(),
    }
  }
  return createStoreIdentity()
}

export function refreshStoreId(): StoreIdentity {
  return createStoreIdentity(randomStoreCode())
}

export function renameStore(name: string): StoreIdentity {
  const identity = getStoreIdentity()
  const clean = name.trim().slice(0, 60) || DEFAULT_STORE_NAME
  writeString(STORAGE_KEYS.storeName, clean)
  return { ...identity, name: clean }
}

export function renameChef(chefName: string): StoreIdentity {
  const identity = getStoreIdentity()
  const clean = chefName.trim().slice(0, 40) || DEFAULT_CHEF_NAME
  writeString(STORAGE_KEYS.storeChefName, clean)
  return { ...identity, chefName: clean }
}

export function isStoreOpenByDefault(): boolean {
  const stored = readString(STORAGE_KEYS.storeOpen)
  return stored === null ? true : stored === 'true'
}

export function persistStoreOpen(open: boolean): void {
  writeString(STORAGE_KEYS.storeOpen, String(open))
}

/**
 * Client ID is a permanent device identity, independent from Peer ID,
 * connection, session and order identifiers.
 */
export function getClientIdentity(): ClientIdentity {
  const stored = readJson<ClientIdentity>(STORAGE_KEYS.clientIdentity)
  if (stored?.id && stored.token) return stored
  const identity: ClientIdentity = {
    id: generateUuid(),
    token: generateToken(),
    createdAt: Date.now(),
  }
  writeJson(STORAGE_KEYS.clientIdentity, identity)
  return identity
}

export function resetClientIdentity(): ClientIdentity {
  const identity: ClientIdentity = {
    id: generateUuid(),
    token: generateToken(),
    createdAt: Date.now(),
  }
  writeJson(STORAGE_KEYS.clientIdentity, identity)
  removeKey(STORAGE_KEYS.clientBinding)
  return identity
}

export function getClientBinding(): ClientBinding | null {
  const binding = readJson<ClientBinding>(STORAGE_KEYS.clientBinding)
  if (!binding?.storeId || !isValidStoreCode(binding.storeId)) return null
  return {
    ...binding,
    name: binding.name?.trim() || 'Amiguito',
    table: Number.isInteger(binding.table) && binding.table > 0 ? binding.table : 1,
    sessionId: binding.sessionId ?? null,
    joinedAt: binding.joinedAt || Date.now(),
    storeTheme: binding.storeTheme === 'girl' || binding.storeTheme === 'boy'
      ? binding.storeTheme
      : undefined,
  }
}

export function saveClientBinding(binding: ClientBinding): void {
  writeJson(STORAGE_KEYS.clientBinding, binding)
}

export function clearClientBinding(): void {
  removeKey(STORAGE_KEYS.clientBinding)
}
