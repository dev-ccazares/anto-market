import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Save, Trash2 } from 'lucide-react'
import { createElement } from 'react'
import { TOAST_DURATION_MS, useToastStore } from './toastStore'

const cartIcon = createElement(Trash2, { size: 16 })
const profileIcon = createElement(Save, { size: 18 })

beforeEach(() => {
  vi.useFakeTimers()
  useToastStore.getState().dismissToast()
})

afterEach(() => {
  useToastStore.getState().dismissToast()
  vi.useRealTimers()
})

describe('small notifications', () => {
  it('dismisses a cart confirmation automatically after three seconds', () => {
    useToastStore.getState().showToast('Carrito vaciado.', cartIcon)

    expect(useToastStore.getState().toast?.message).toBe('Carrito vaciado.')
    expect(useToastStore.getState().toast?.icon).toBe(cartIcon)
    vi.advanceTimersByTime(TOAST_DURATION_MS - 1)
    expect(useToastStore.getState().toast).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(useToastStore.getState().toast).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('replaces the previous notification and restarts its timeout', () => {
    useToastStore.getState().showToast('Carrito vaciado.', cartIcon)
    vi.advanceTimersByTime(2000)
    useToastStore.getState().showToast('Perfil guardado.', profileIcon)

    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(1000)
    expect(useToastStore.getState().toast?.message).toBe('Perfil guardado.')
    expect(useToastStore.getState().toast?.icon).toBe(profileIcon)
    vi.advanceTimersByTime(2000)
    expect(useToastStore.getState().toast).toBeNull()
  })

  it('gives repeated messages a new identity and their own display time', () => {
    useToastStore.getState().showToast('Carrito vaciado.')
    const firstId = useToastStore.getState().toast?.id
    vi.advanceTimersByTime(2000)
    useToastStore.getState().showToast('Carrito vaciado.')

    expect(useToastStore.getState().toast?.id).not.toBe(firstId)
    expect(vi.getTimerCount()).toBe(1)
    vi.advanceTimersByTime(TOAST_DURATION_MS - 1)
    expect(useToastStore.getState().toast?.message).toBe('Carrito vaciado.')
    vi.advanceTimersByTime(1)
    expect(useToastStore.getState().toast).toBeNull()
  })

  it('cancels the timer when dismissed manually', () => {
    useToastStore.getState().showToast('Carrito vaciado.')
    useToastStore.getState().dismissToast()

    expect(useToastStore.getState().toast).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })
})
