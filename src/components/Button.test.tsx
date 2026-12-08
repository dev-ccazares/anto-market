import { Save, X } from 'lucide-react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Button } from './Button'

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
