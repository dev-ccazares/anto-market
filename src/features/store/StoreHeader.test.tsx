import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { useStoreStore } from '../../stores/storeStore'
import { StoreHeader } from './StoreHeader'

describe('store header on mobile', () => {
  it('keeps the logo and store name visible without clipping the name', () => {
    const html = renderToStaticMarkup(<StoreHeader onOpenProfile={() => undefined} />)
    const brandClasses = html.match(/<div class="([^"]*)"><svg viewBox="0 0 80 80"/)?.[1].split(' ')
    const headingClasses = html.match(/<h1 class="([^"]*)"/)?.[1].split(' ')

    expect(brandClasses).toContain('size-10')
    expect(brandClasses?.some((name) => name.includes('hidden'))).toBe(false)
    expect(headingClasses).toContain('text-base')
    expect(headingClasses).toContain('wrap-anywhere')
    expect(headingClasses).not.toContain('truncate')
    expect(html).toContain(useStoreStore.getInitialState().identity.name)
  })

  it('keeps both store and connection indicators visible on mobile with accessible labels', () => {
    const html = renderToStaticMarkup(<StoreHeader onOpenProfile={() => undefined} />)
    const badges = [...html.matchAll(/<span role="status" title="([^"]*)" class="([^"]*)"/g)]

    expect(badges).toHaveLength(2)
    expect(badges[0]?.[1]).toMatch(/^Tienda (abierta|cerrada)$/)
    for (const badge of badges) {
      expect(badge[2]?.split(' ').some((name) => name.includes('hidden'))).toBe(false)
    }
    expect(html.match(/class="sr-only sm:not-sr-only"/g)).toHaveLength(2)
  })
})
