import { CircleAlert, DoorClosed, DoorOpen, RefreshCw, Wifi, WifiOff } from 'lucide-react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ConnectionBadge } from './ConnectionBadge'

describe('responsive status indicators', () => {
  it.each([
    { tone: 'online', label: 'En línea', icon: Wifi },
    { tone: 'offline', label: 'Fuera de línea', icon: WifiOff },
    { tone: 'connecting', label: 'Reconectando', icon: RefreshCw },
    { tone: 'closed', label: 'Tienda cerrada', icon: DoorClosed },
    { tone: 'error', label: 'Sesión rechazada', icon: CircleAlert },
  ] as const)('uses an accessible icon for $tone with text only on larger screens', ({ tone, label, icon }) => {
    const badge = ConnectionBadge({ tone, label })
    const html = renderToStaticMarkup(badge)

    expect(badge.props.children[0].type).toBe(icon)
    expect(badge.props.children[0].props['aria-hidden']).toBe('true')
    expect(badge.props.className).toContain('shrink-0')
    expect(html).toContain('role="status"')
    expect(html).toContain(`title="${label}"`)
    expect(html).toContain(`<span class="sr-only sm:not-sr-only">${label}</span>`)
    expect(badge.props.children[0].props.className.includes('motion-safe:animate-spin'))
      .toBe(tone === 'connecting')
  })

  it.each([
    { tone: 'online', label: 'Tienda abierta', icon: DoorOpen },
    { tone: 'closed', label: 'Tienda cerrada', icon: DoorClosed },
  ] as const)('distinguishes the $label icon from connectivity', ({ tone, label, icon }) => {
    const badge = ConnectionBadge({ kind: 'store', tone, label })
    expect(badge.props.children[0].type).toBe(icon)
  })
})
