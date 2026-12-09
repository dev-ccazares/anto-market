import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThemeToggle } from './ThemeToggle'

describe('theme toggle', () => {
  it('renders the girl and boy faces and marks only the current choice', () => {
    const html = renderToStaticMarkup(
      <ThemeToggle value="boy" onChange={() => undefined} />,
    )

    expect(html).toContain('Niña')
    expect(html).toContain('Niño')
    expect(html).toContain('role="radiogroup"')
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1)
    expect(html).toMatch(/aria-checked="true"[^>]*>.*?Niño/s)
  })
})
