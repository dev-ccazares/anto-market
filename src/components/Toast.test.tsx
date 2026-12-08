import { renderToStaticMarkup } from 'react-dom/server'
import { Save, Trash2 } from 'lucide-react'
import type { ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TOAST_DURATION_MS } from '../stores/toastStore'
import { Toast } from './Toast'

const toastState = vi.hoisted(() => ({
  toast: null as { id: number; message: string; icon?: ReactElement } | null,
  dismissToast: vi.fn(),
}))

vi.mock('../stores/toastStore', async (importOriginal) => ({
  ...await importOriginal<typeof import('../stores/toastStore')>(),
  useToastStore: (selector: (state: typeof toastState) => unknown) => selector(toastState),
}))

beforeEach(() => {
  toastState.toast = null
})

describe('glass toast', () => {
  it('keeps the live region mounted while there is no notification', () => {
    const html = renderToStaticMarkup(<Toast />)

    expect(html).toContain('role="status"')
    expect(html).toContain('aria-live="polite"')
    expect(html).toContain('aria-atomic="true"')
    expect(html).not.toContain('<button')
    expect(html).not.toContain('toast-countdown')
  })

  it('shows the confirmation with an accessible close action and a synchronized countdown', () => {
    toastState.toast = { id: 1, message: 'Carrito vaciado.' }
    const html = renderToStaticMarkup(<Toast />)

    expect(html).toContain('toast-glass')
    expect(html).not.toContain('¡Listo!')
    expect(html).toContain('Carrito vaciado.')
    expect(html).toContain('aria-label="Cerrar notificación"')
    expect(html).toContain('type="button"')
    expect(html).toContain('toast-countdown')
    expect(html).toContain(`animation-duration:${TOAST_DURATION_MS}ms`)
    expect(html).toContain('text-ink')
    expect(html).toContain('bg-white/80')
    expect(html).not.toContain('text-berry')
    expect(html).not.toContain('from-rose')
    expect(html).not.toContain('to-mint-deep')
    // The only icon left is the accessible close action.
    expect(html.match(/<svg\b/g)).toHaveLength(1)
    expect(html).not.toMatch(/#(?:8defff|b7f5ff|b8caff)/i)
  })

  it.each([
    { message: 'Carrito vaciado.', icon: <Trash2 size={16} /> },
    { message: 'Perfil guardado.', icon: <Save size={18} /> },
  ])('uses the action icon for "$message" without a colored badge', ({ message, icon }) => {
    toastState.toast = { id: 1, message, icon }
    const html = renderToStaticMarkup(<Toast />)
    const iconHtml = renderToStaticMarkup(icon)

    expect(html).toContain(`<span class="inline-flex shrink-0" aria-hidden="true">${iconHtml}</span>`)
    expect(html).toContain(message)
    expect(html.match(/<svg\b/g)).toHaveLength(2)
    expect(html).toContain('text-ink')
    expect(html).not.toContain('text-berry')
    expect(html).not.toContain('¡Listo!')
  })
})
