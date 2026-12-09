import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TOAST_DURATION_MS, useToastStore } from '../stores/toastStore'
import { copyText } from '../utils/share'
import { CopyButton } from './CopyButton'

vi.mock('../utils/share', () => ({ copyText: vi.fn() }))

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  useToastStore.getState().dismissToast()
})

afterEach(() => {
  useToastStore.getState().dismissToast()
  vi.useRealTimers()
})

function button() {
  return CopyButton({
    text: 'A7K2M9',
    successMessage: 'Código copiado.',
    errorMessage: 'No se pudo copiar el código.',
    children: 'Copiar',
  })
}

describe('copy feedback', () => {
  it('shows the existing toast only after copying and dismisses it automatically', async () => {
    let finish: (ok: boolean) => void = () => undefined
    vi.mocked(copyText).mockReturnValue(new Promise((resolve) => { finish = resolve }))

    const pending = button().props.onClick()
    expect(copyText).toHaveBeenCalledExactlyOnceWith('A7K2M9')
    expect(useToastStore.getState().toast).toBeNull()
    finish(true)
    await pending

    expect(useToastStore.getState().toast?.message).toBe('Código copiado.')
    vi.advanceTimersByTime(TOAST_DURATION_MS)
    expect(useToastStore.getState().toast).toBeNull()
  })

  it('shows an error toast instead of a success message when copying fails', async () => {
    vi.mocked(copyText).mockResolvedValue(false)
    await button().props.onClick()
    expect(useToastStore.getState().toast?.message).toBe('No se pudo copiar el código.')
  })
})
