import { describe, expect, it } from 'vitest'
import {
  STORE_PEER_NAMESPACE,
  cartKey,
  generateToken,
  generateUuid,
  isValidStoreCode,
  normalizeStoreCode,
  parseStoreCodeInput,
  randomStoreCode,
  sessionKey,
  storePeerId,
  storeUrl,
} from './ids'

describe('store codes', () => {
  it('generates a six-character code from the unambiguous alphabet', () => {
    for (let index = 0; index < 50; index += 1) {
      const code = randomStoreCode()
      expect(code).toHaveLength(6)
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
      expect(isValidStoreCode(code)).toBe(true)
    }
  })

  it('normalizes pasted codes and rejects ambiguous characters', () => {
    expect(normalizeStoreCode(' a7k-2m9 ')).toBe('A7K2M9')
    expect(normalizeStoreCode('ABCDEFG')).toBe('ABCDEF')
    expect(isValidStoreCode('A7K2M9')).toBe(true)
    expect(isValidStoreCode('A7K2M0')).toBe(false)
    expect(isValidStoreCode('A7K2M')).toBe(false)
  })

  it('parses a plain code, a share URL and a pasted link', () => {
    expect(parseStoreCodeInput('a7k2m9')).toBe('A7K2M9')
    expect(parseStoreCodeInput('https://antomarket.kimsasoft.com/?store=a7k2m9')).toBe('A7K2M9')
    expect(parseStoreCodeInput('https://example.test/path?foo=1&store=A7K2M9#frag')).toBe('A7K2M9')
    expect(parseStoreCodeInput('not a store')).toBeNull()
  })

  it('builds the versioned peer namespace and per-client keys', () => {
    expect(storePeerId('A7K2M9')).toBe(`${STORE_PEER_NAMESPACE}A7K2M9`)
    expect(sessionKey('A7K2M9', 'client-1')).toBe('A7K2M9:client-1')
    expect(cartKey('A7K2M9', 'client-1')).toBe('A7K2M9:client-1')
  })

  it('builds a share URL without losing the current origin', () => {
    expect(storeUrl('A7K2M9')).toBe('https://antomarket.test/?store=A7K2M9')
  })
})

describe('identifiers', () => {
  it('creates RFC 4122 version 4 UUIDs', () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateUuid()))
    expect(ids.size).toBe(100)
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    }
  })

  it('creates long random session tokens', () => {
    const token = generateToken()
    expect(token).toMatch(/^[0-9a-f]{64}$/)
    expect(generateToken()).not.toBe(token)
  })
})
