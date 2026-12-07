import { useEffect, useState } from 'react'
import { BrandMark } from './components/Brand'
import { Button } from './components/Button'
import { HomeScreen } from './components/HomeScreen'
import { StoreScreen } from './features/store/StoreScreen'
import { CustomerScreen } from './features/customer/CustomerScreen'
import { useBootstrap } from './hooks/useBootstrap'
import { useAudioUnlock } from './hooks/useAudioUnlock'
import { usePwaUpdate } from './hooks/usePwaUpdate'
import { useAppStore } from './stores/appStore'
import { useCustomerStore } from './stores/customerStore'
import { useOrdersStore } from './stores/ordersStore'
import { applyPwaUpdate } from './services/pwa/register'

export default function App() {
  const ready = useBootstrap()
  const screen = useAppStore((state) => state.screen)
  const currentOrder = useOrdersStore((state) => state.currentOrder)
  const outboxCount = useCustomerStore((state) => state.outboxCount)
  const pendingOrders = useCustomerStore((state) =>
    state.orders.some((order) => order.status === 'pending_confirmation'),
  )
  const { needRefresh, offlineReady } = usePwaUpdate()
  const [showOfflineReady, setShowOfflineReady] = useState(false)

  useAudioUnlock()

  const hasActiveOrders = Boolean(currentOrder) || outboxCount > 0 || pendingOrders

  useEffect(() => {
    if (!offlineReady) return
    // oxlint-disable-next-line react/set-state-in-effect
    setShowOfflineReady(true)
    const timer = window.setTimeout(() => setShowOfflineReady(false), 6000)
    return () => window.clearTimeout(timer)
  }, [offlineReady])

  if (!ready) {
    return (
      <main className="safe-top safe-bottom flex min-h-svh flex-col items-center justify-center gap-4 px-4">
        <BrandMark size="lg" className="animate-float" />
        <p className="text-xl font-black text-berry">Preparando la cocina…</p>
        <div className="h-3 w-48 overflow-hidden rounded-full bg-white">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-rose" />
        </div>
      </main>
    )
  }

  return (
    <>
      {screen === 'home' && <HomeScreen />}
      {screen === 'store' && <StoreScreen />}
      {screen === 'customer' && <CustomerScreen />}

      {(needRefresh || showOfflineReady) && (
        <div className="fixed bottom-3 left-1/2 z-50 w-[min(94vw,560px)] -translate-x-1/2">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-white bg-white/95 px-3 py-2 shadow-[0_8px_30px_rgba(87,54,78,0.25)] backdrop-blur">
            <p className="min-w-0 flex-1 text-sm font-black text-ink">
              {needRefresh
                ? hasActiveOrders
                  ? 'Hay una actualización lista. La aplicaremos cuando termines los pedidos.'
                  : 'Hay una nueva versión de Anto Market.'
                : '¡Lista para jugar sin internet!'}
            </p>
            {needRefresh && !hasActiveOrders && (
              <Button variant="green" size="sm" onClick={applyPwaUpdate}>
                Actualizar
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
