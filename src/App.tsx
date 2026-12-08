import { useEffect, useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { BrandMark } from './components/Brand'
import { Button } from './components/Button'
import { HomeScreen } from './components/HomeScreen'
import { StoreScreen } from './features/store/StoreScreen'
import { CustomerScreen } from './features/customer/CustomerScreen'
import { useBootstrap } from './hooks/useBootstrap'
import { useAudioUnlock } from './hooks/useAudioUnlock'
import { useHasActiveOrders } from './hooks/useHasActiveOrders'
import { useAppStore } from './stores/appStore'
import { usePwaStore } from './stores/pwaStore'
import { applyPwaUpdate } from './services/pwa/register'

export default function App() {
  const ready = useBootstrap()
  const screen = useAppStore((state) => state.screen)
  const initializePwa = usePwaStore((state) => state.initialize)
  const needRefresh = usePwaStore((state) => state.needRefresh)
  const offlineReady = usePwaStore((state) => state.offlineReady)
  const updateRequested = usePwaStore((state) => state.updateRequested)
  const requestUpdate = usePwaStore((state) => state.requestUpdate)
  const hasActiveOrders = useHasActiveOrders()
  const [showOfflineReady, setShowOfflineReady] = useState(false)
  const applyingUpdate = useRef(false)

  useAudioUnlock()

  useEffect(() => {
    initializePwa()
  }, [initializePwa])

  useEffect(() => {
    if (!offlineReady) return
    // oxlint-disable-next-line react/set-state-in-effect
    setShowOfflineReady(true)
    const timer = window.setTimeout(() => setShowOfflineReady(false), 6000)
    return () => window.clearTimeout(timer)
  }, [offlineReady])

  /**
   * Never reload the app while an order is in flight. If the adult pressed
   * "Actualizar ahora" (or used "Buscar actualizaciones"), the update is
   * applied on its own as soon as the last order is delivered or cancelled.
   */
  useEffect(() => {
    if (!needRefresh || !updateRequested || hasActiveOrders) return
    if (applyingUpdate.current) return
    applyingUpdate.current = true
    applyPwaUpdate()
  }, [needRefresh, updateRequested, hasActiveOrders])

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
        <div className="fixed bottom-3 left-1/2 z-50 flex w-[min(94vw,560px)] -translate-x-1/2 flex-col gap-2">
          {needRefresh && (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-white bg-white/95 px-3 py-2 shadow-[0_8px_30px_rgba(87,54,78,0.25)] backdrop-blur"
            >
              <Sparkles size={22} className="shrink-0 text-berry" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-black text-berry">¡Tenemos novedades!</p>
                <p className="text-xs font-bold text-ink-soft">
                  {hasActiveOrders
                    ? updateRequested
                      ? 'Actualizaremos solitos cuando termines los pedidos.'
                      : 'Termina los pedidos para actualizar sin perder nada.'
                    : 'Hay una versión nueva de Anto Market.'}
                </p>
              </div>
              {!updateRequested && (
                <Button variant="green" size="sm" onClick={requestUpdate}>
                  Actualizar ahora
                </Button>
              )}
            </div>
          )}

          {showOfflineReady && (
            <div className="rounded-2xl border-2 border-white bg-white/95 px-3 py-2 text-center text-sm font-black text-ink shadow-[0_8px_30px_rgba(87,54,78,0.25)] backdrop-blur">
              ¡Lista para jugar sin internet!
            </div>
          )}
        </div>
      )}
    </>
  )
}
