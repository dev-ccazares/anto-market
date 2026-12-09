import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearClientBinding,
  getClientBinding,
  getClientIdentity,
  getStoreIdentity,
  isStoreOpenByDefault,
  persistStoreOpen,
  refreshStoreId,
  renameChef,
  renameStore,
  saveClientBinding,
} from './identity'
import { STORAGE_KEYS } from '../../utils/localStore'

beforeEach(() => {
  window.localStorage.clear()
})

describe('permanent store identity', () => {
  it('creates a valid store ID and keeps it across reads', () => {
    const first = getStoreIdentity()
    const second = getStoreIdentity()
    expect(first.id).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    expect(second.id).toBe(first.id)
    expect(second.name).toBe('Anto Market')
    expect(second.chefName).toBe('Anto')
    expect(window.localStorage.getItem(STORAGE_KEYS.storeId)).toBe(first.id)
  })

  it('only changes the ID through an explicit refresh', () => {
    const first = getStoreIdentity()
    const refreshed = refreshStoreId()
    expect(refreshed.id).not.toBe(first.id)
    expect(getStoreIdentity().id).toBe(refreshed.id)
    expect(getStoreIdentity().name).toBe(first.name)
  })

  it('renames the store without touching its permanent ID', () => {
    const first = getStoreIdentity()
    const renamed = renameStore('  Anto Café  ')
    expect(renamed.id).toBe(first.id)
    expect(renamed.name).toBe('Anto Café')
    expect(getStoreIdentity().name).toBe('Anto Café')
  })

  it('renames the chef without touching the store ID or name', () => {
    const first = getStoreIdentity()
    const renamed = renameChef('  Marta  ')
    expect(renamed.id).toBe(first.id)
    expect(renamed.name).toBe(first.name)
    expect(renamed.chefName).toBe('Marta')
    expect(getStoreIdentity().chefName).toBe('Marta')
  })

  it('defaults to open and persists a manual close', () => {
    expect(isStoreOpenByDefault()).toBe(true)
    persistStoreOpen(false)
    expect(isStoreOpenByDefault()).toBe(false)
    persistStoreOpen(true)
    expect(isStoreOpenByDefault()).toBe(true)
  })
})

describe('permanent client identity', () => {
  it('keeps the same client ID and token across reads', () => {
    const first = getClientIdentity()
    const second = getClientIdentity()
    expect(first.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(first.token).toMatch(/^[0-9a-f]{64}$/)
    expect(second.id).toBe(first.id)
    expect(second.token).toBe(first.token)
  })

  it('does not mix the client ID with the binding or session ID', () => {
    const identity = getClientIdentity()
    saveClientBinding({
      storeId: 'A7K2M9',
      storeName: 'Anto Market',
      name: 'Anto',
      table: 2,
      sessionId: 'session-1',
      joinedAt: Date.now(),
    })
    const binding = getClientBinding()
    expect(binding?.storeId).toBe('A7K2M9')
    expect(binding?.sessionId).toBe('session-1')
    expect(binding?.name).toBe('Anto')
    expect(identity.id).not.toBe(binding?.sessionId)
  })

  it('ignores a malformed binding and clears it on request', () => {
    window.localStorage.setItem(STORAGE_KEYS.clientBinding, JSON.stringify({ storeId: 'bad' }))
    expect(getClientBinding()).toBeNull()
    saveClientBinding({
      storeId: 'A7K2M9',
      storeName: 'Anto Market',
      name: 'Anto',
      table: 2,
      sessionId: null,
      joinedAt: Date.now(),
    })
    clearClientBinding()
    expect(getClientBinding()).toBeNull()
  })
})
