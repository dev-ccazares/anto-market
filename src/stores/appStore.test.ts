import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEYS, readString, removeKey } from '../utils/localStore'
import { useAppStore } from './appStore'

beforeEach(() => {
  removeKey(STORAGE_KEYS.theme)
  useAppStore.setState({ theme: null })
})

describe('theme preference', () => {
  it('starts without a choice and persists the selected style', () => {
    expect(useAppStore.getState().theme).toBeNull()

    useAppStore.getState().setTheme('girl')
    expect(useAppStore.getState().theme).toBe('girl')
    expect(readString(STORAGE_KEYS.theme)).toBe('girl')

    useAppStore.getState().setTheme('boy')
    expect(useAppStore.getState().theme).toBe('boy')
    expect(readString(STORAGE_KEYS.theme)).toBe('boy')
  })
})
