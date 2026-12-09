import { useEffect, useState } from 'react'
import { BrandMark } from './components/Brand'
import { HomeScreen } from './components/HomeScreen'
import { Modal } from './components/Modal'
import { ThemeToggle } from './components/ThemeToggle'
import { Toast } from './components/Toast'
import { StoreScreen } from './features/store/StoreScreen'
import { CustomerScreen } from './features/customer/CustomerScreen'
import { useBootstrap } from './hooks/useBootstrap'
import { useAudioUnlock } from './hooks/useAudioUnlock'
import { useHasActiveOrders } from './hooks/useHasActiveOrders'
import { useAppStore } from './stores/appStore'
import { usePwaStore } from './stores/pwaStore'
import { applyPwaUpdate, updateAlreadyAttempted } from './services/pwa/register'

export default function App() {
  const ready = useBootstrap()
  const screen = useAppStore((state) => state.screen)
  const theme = useAppStore((state) => state.theme)
  const setTheme = useAppStore((state) => state.setTheme)
  const initializePwa = usePwaStore((state) => state.initialize)
  const needRefresh = usePwaStore((state) => state.needRefresh)
  const offlineReady = usePwaStore((state) => state.offlineReady)
  const retryToken = usePwaStore((state) => state.retryToken)
  const hasActiveOrders = useHasActiveOrders()
  const [showOfflineReady, setShowOfflineReady] = useState(false)
  const [updating, setUpdating] = useState(false)
  const updateBlocked = needRefresh && !hasActiveOrders && updateAlreadyAttempted()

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
   * Apply a detected update on its own. While an order is in flight the reload
   * waits, and it is applied automatically as soon as the last order is
   * delivered or cancelled. The short delay lets "Actualizando…" paint before
   * the page reloads.
   */
  useEffect(() => {
    if (!needRefresh || hasActiveOrders || updateAlreadyAttempted()) {
      if (needRefresh) {
        // oxlint-disable-next-line react/set-state-in-effect
        setUpdating(false)
      }
      return
    }

    // oxlint-disable-next-line react/set-state-in-effect
    setUpdating(true)
    const timer = window.setTimeout(() => applyPwaUpdate(), 500)
    return () => window.clearTimeout(timer)
  }, [needRefresh, hasActiveOrders, retryToken])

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
      <Toast />

      {theme === null && (
        <Modal open onClose={() => undefined} title="¿Cómo quieres los colores?" hideClose size="sm">
          <p className="mb-4 text-center text-sm font-bold text-ink-soft">
            Elige el estilo que más te guste. Podrás cambiarlo cuando quieras desde el perfil.
          </p>
          <ThemeToggle value={theme} onChange={setTheme} />
        </Modal>
      )}

      {updating && (
        <div
          role="status"
          aria-live="polite"
          className="safe-top safe-bottom fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-cream px-4"
        >
          <BrandMark size="lg" className="animate-float" />
          <p className="text-xl font-black text-berry">Actualizando…</p>
          <div className="h-3 w-48 overflow-hidden rounded-full bg-white">
            <div className="h-full w-full animate-pulse rounded-full bg-rose" />
          </div>
        </div>
      )}

      {(showOfflineReady || (needRefresh && hasActiveOrders) || updateBlocked) && (
        <div className="fixed bottom-3 left-1/2 z-50 flex w-[min(94vw,560px)] -translate-x-1/2 flex-col gap-2">
          {needRefresh && hasActiveOrders && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border-2 border-white bg-white/95 px-3 py-2 text-center text-sm font-black text-ink shadow-[0_8px_30px_rgba(87,54,78,0.25)] backdrop-blur"
            >
              Hay una versión nueva. Actualizaremos al terminar los pedidos.
            </div>
          )}

          {updateBlocked && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border-2 border-white bg-white/95 px-3 py-2 text-center text-sm font-black text-ink shadow-[0_8px_30px_rgba(87,54,78,0.25)] backdrop-blur"
            >
              No se pudo completar la actualización. Usa “Buscar actualizaciones” en el perfil.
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
