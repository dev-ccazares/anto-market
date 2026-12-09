import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RemoteBar } from './RemoteBar'

describe('store summary bar', () => {
  it('keeps counts and sharing controls without repeating the header connection indicator', () => {
    const html = renderToStaticMarkup(
      <RemoteBar queueCount={2} salesCount={3} earned={7} onOpenProfile={() => undefined} />,
    )
    expect(html).toContain('3 ventas')
    expect(html).toContain('en espera')
    expect(html).toContain('Código y QR')
    expect(html).not.toContain('role="status"')
    expect(html).not.toContain('Lista para recibir pedidos')
    expect(html).not.toContain('Los pedidos nuevos se atienden solos')
  })
})
