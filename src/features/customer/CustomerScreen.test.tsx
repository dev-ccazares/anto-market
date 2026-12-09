import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppStore, type ThemeChoice } from '../../stores/appStore'
import { useCustomerStore } from '../../stores/customerStore'
import { CustomerScreen } from './CustomerScreen'
import { StoreStatusBanner } from './StoreStatusBanner'

vi.mock('../../utils/version', () => ({ APP_VERSION: 'test' }))

// Read the current Zustand state during these Node-only render tests instead
// of the server snapshot captured when each store was first created.
vi.mock('../../stores/customerStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../stores/customerStore')>()
  type State = ReturnType<typeof actual.useCustomerStore.getState>
  return {
    ...actual,
    useCustomerStore: Object.assign(
      <T,>(selector: (state: State) => T) => selector(actual.useCustomerStore.getState()),
      actual.useCustomerStore,
    ),
  }
})

vi.mock('../../stores/appStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../stores/appStore')>()
  type State = ReturnType<typeof actual.useAppStore.getState>
  return {
    ...actual,
    useAppStore: Object.assign(
      <T,>(selector: (state: State) => T) => selector(actual.useAppStore.getState()),
      actual.useAppStore,
    ),
  }
})

beforeEach(() => {
  useAppStore.setState({ theme: 'girl' })
  useCustomerStore.setState({
    ...useCustomerStore.getInitialState(),
    binding: {
      storeId: 'A7K2M9',
      storeName: 'Café de Leo',
      name: 'Luna',
      table: 1,
      sessionId: 'session-1',
      joinedAt: 1,
    },
    storeName: 'Café de Leo',
    chefName: 'Leo',
    storeTheme: 'boy',
    connectionStatus: 'connected',
  })
})

describe('customer store wording', () => {
  it.each([
    { store: 'boy', customer: 'girl', our: 'Nuestro' },
    { store: 'girl', customer: 'boy', our: 'Nuestra' },
  ] as const)('uses the $store store theme, not the $customer customer theme', ({ store, customer, our }) => {
    useAppStore.setState({ theme: customer })
    useCustomerStore.setState({ storeTheme: store })
    const html = renderToStaticMarkup(
      <StoreStatusBanner
        availability={{ open: false, reason: 'manual', updatedAt: 1 }}
        connectionStatus="connected"
        onReconnect={() => undefined}
      />,
    )
    expect(html).toContain(`${our} chef Leo está descansando.`)
  })

  it.each(['girl', 'boy'] as ThemeChoice[])('does not infer an unknown store theme from the %s customer', (theme) => {
    useAppStore.setState({ theme })
    useCustomerStore.setState({ storeTheme: null })
    const html = renderToStaticMarkup(
      <StoreStatusBanner
        availability={{ open: false, reason: 'host_offline', updatedAt: 1 }}
        connectionStatus="offline"
        onReconnect={() => undefined}
      />,
    )
    expect(html).toContain('Nuestra chef Leo está descansando.')
  })

  it('still greets the customer using the customer theme', () => {
    const html = renderToStaticMarkup(
      <StoreStatusBanner
        availability={{ open: true, reason: null, updatedAt: 1 }}
        connectionStatus="connected"
        onReconnect={() => undefined}
      />,
    )
    expect(html).toContain('¡Bienvenida a Café de Leo!')
  })

  it('uses the configured store name in the customer menu, keeping the app footer unchanged', () => {
    const html = renderToStaticMarkup(<CustomerScreen />)
    expect(html).toMatch(/<h2[^>]*>.*?Menú de Café de Leo<\/h2>/)
    expect(html).not.toContain('Menú de Anto Market')
    expect(html).toContain('Anto Market')
    expect(html).toContain('Hecho con amor para Anto')
  })
})
