import { Coffee, Save, X } from 'lucide-react'
import type { MouseEvent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useToastStore } from '../stores/toastStore'
import { Button } from './Button'

beforeEach(() => {
  vi.useFakeTimers()
  useToastStore.getState().dismissToast()
})

afterEach(() => {
  useToastStore.getState().dismissToast()
  vi.useRealTimers()
})

function clickEvent() {
  return {
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true
    },
  } as MouseEvent<HTMLButtonElement>
}

describe('action button icons', () => {
  it('keeps the icon from shrinking and the text as the accessible name', () => {
    const html = renderToStaticMarkup(<Button icon={<Save size={18} />}>Guardar</Button>)
    expect(html).toContain('<span class="inline-flex shrink-0" aria-hidden="true"><svg')
    expect(html).toContain('Guardar</button>')
    expect(html.match(/<svg\b/g)).toHaveLength(1)
  })

  it('preserves the accessible label and disabled state for an icon-only button', () => {
    const html = renderToStaticMarkup(
      <Button icon={<X size={18} />} aria-label="Cerrar" disabled />,
    )
    expect(html).toContain('aria-label="Cerrar"')
    expect(html).toContain('disabled=""')
    expect(html).toContain('type="button"')
    expect(html).toContain('aria-hidden="true"')
  })
})

describe('automatic action feedback', () => {
  it.each([
    { name: 'save', icon: <Save size={18} /> },
    { name: 'any other action', icon: <Coffee size={22} strokeWidth={1.5} /> },
  ])('reuses the exact button icon for $name', async ({ icon }) => {
    const onClick = vi.fn(() => {
      expect(useToastStore.getState().toast).toBeNull()
    })
    const event = clickEvent()
    const button = Button({ icon, onClick, successMessage: 'Acción completada.' })

    await button.props.onClick(event)

    expect(onClick).toHaveBeenCalledWith(event)
    expect(useToastStore.getState().toast?.message).toBe('Acción completada.')
    expect(useToastStore.getState().toast?.icon).toBe(icon)
  })

  it('waits for an asynchronous action before showing its confirmation', async () => {
    let finish: (() => void) | undefined
    const action = new Promise<void>((resolve) => { finish = resolve })
    const icon = <Save size={18} />
    const button = Button({
      icon,
      onClick: () => action,
      successMessage: 'Acción completada.',
    })

    const click = button.props.onClick(clickEvent())
    expect(useToastStore.getState().toast).toBeNull()
    finish?.()
    await click

    expect(useToastStore.getState().toast?.icon).toBe(icon)
    expect(useToastStore.getState().toast?.message).toBe('Acción completada.')
  })

  it.each([
    { name: 'throws', action: () => { throw new Error('Action failed') } },
    { name: 'rejects', action: () => Promise.reject(new Error('Action failed')) },
  ])('does not show a success notification when the action $name', async ({ action }) => {
    const button = Button({
      icon: <Save size={18} />,
      onClick: action,
      successMessage: 'Acción completada.',
    })

    await expect(button.props.onClick(clickEvent())).rejects.toThrow('Action failed')
    expect(useToastStore.getState().toast).toBeNull()
  })

  it('does not show a confirmation when the action prevents the default', async () => {
    const button = Button({
      icon: <Save size={18} />,
      onClick: (event) => event.preventDefault(),
      successMessage: 'Acción completada.',
    })

    await button.props.onClick(clickEvent())

    expect(useToastStore.getState().toast).toBeNull()
  })

  it('leaves buttons without a success message unchanged', () => {
    const onClick = vi.fn()
    const button = Button({ icon: <Save size={18} />, onClick })

    expect(button.props.onClick).toBe(onClick)
    button.props.onClick(clickEvent())
    expect(onClick).toHaveBeenCalledOnce()
    expect(useToastStore.getState().toast).toBeNull()
  })

  it('does not forward the success message as an HTML attribute', () => {
    const html = renderToStaticMarkup(
      <Button icon={<Save size={18} />} successMessage="Acción completada.">Guardar</Button>,
    )

    expect(html).not.toContain('successMessage')
    expect(html).not.toContain('Acción completada.')
  })
})
