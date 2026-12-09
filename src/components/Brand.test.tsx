import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BrandMark } from './Brand'

describe('responsive brand mark', () => {
  it.each([
    { size: 'sm', mobile: 'size-10', desktop: 'sm:size-14', art: 'size-7', desktopArt: 'sm:size-10' },
    { size: 'md', mobile: 'size-14', desktop: 'sm:size-20', art: 'size-10', desktopArt: 'sm:size-16' },
  ] as const)('keeps the $size logo visible with smaller mobile artwork', ({ size, mobile, desktop, art, desktopArt }) => {
    const html = renderToStaticMarkup(<BrandMark size={size} />)
    const classes = html.match(/^<div class="([^"]*)"/)?.[1].split(' ')
    const svgClasses = html.match(/<svg[^>]*class="([^"]*)"/)?.[1].split(' ')

    expect(classes).toContain('grid')
    expect(classes).toContain('shrink-0')
    expect(classes).toContain(mobile)
    expect(classes).toContain(desktop)
    expect(classes?.some((name) => name.includes('hidden'))).toBe(false)
    expect(svgClasses).toContain(art)
    expect(svgClasses).toContain(desktopArt)
  })
})
