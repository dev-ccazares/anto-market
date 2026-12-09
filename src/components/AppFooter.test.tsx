import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AppFooter } from './AppFooter'

describe('shared app footer', () => {
  it('uses the mobile footer layout while keeping the app name, local logo and dedication', () => {
    const html = renderToStaticMarkup(<AppFooter className="mt-4" />)
    expect(html).toContain('class="app-footer ')
    expect(html).toContain('mt-4')
    expect(html).toContain('viewBox="0 0 80 80"')
    expect(html).toContain('Anto Market')
    expect(html).toContain('Hecho con amor para Anto')
    expect(html.indexOf('Anto Market')).toBeLessThan(html.indexOf('Hecho con amor para Anto'))
  })
})
