import { useEffect } from 'react'
import { hostService } from '../services/connection/hostService'
import { speechService } from '../services/audio/speech'
import { playBell } from '../services/audio/sounds'
import { useAppStore } from '../stores/appStore'
import { useCatalogStore } from '../stores/catalogStore'
import { useOrdersStore } from '../stores/ordersStore'
import { useStoreStore } from '../stores/storeStore'

/**
 * Connects the store React screen to the framework-independent host service.
 * The host service itself is a singleton, so StrictMode renders cannot create
 * duplicate PeerJS instances.
 */
export function useHostConnection(active: boolean): void {
  const storeId = useStoreStore((state) => state.identity.id)

  useEffect(() => {
    if (!active || !storeId) return

    hostService.start({
      storeId,
      getStoreName: () => useStoreStore.getState().identity.name,
      getAvailability: () => useStoreStore.getState().availability,
      getMenu: () => useCatalogStore.getState().products,
    })

    void useOrdersStore.getState().load(storeId)

    const unsubscribe = hostService.on((event) => {
      switch (event.type) {
        case 'status':
          useStoreStore.getState().setHostStatus(event.status, event.detail)
          break
        case 'clients':
          useStoreStore.getState().setConnectedClients(event.clients)
          void useStoreStore.getState().loadKnownClients()
          break
        case 'order':
          useOrdersStore.getState().addRemoteOrder(event.order)
          if (useAppStore.getState().soundEnabled) {
            playBell()
            speechService.speak(
              `Llegó un pedido nuevo${event.order.table ? ` de la mesa ${event.order.table}` : ''}.`,
              { interrupt: true },
            )
          }
          break
        case 'error':
          useStoreStore
            .getState()
            .setHostStatus(hostService.getStatus(), event.message)
          break
        default:
          break
      }
    })

    return () => {
      unsubscribe()
      // StrictMode remounts effects while the screen is still "store". Only
      // stop the host when the user really leaves the store screen.
      window.setTimeout(() => {
        if (useAppStore.getState().screen !== 'store') hostService.stop()
      }, 350)
    }
  }, [active, storeId])
}
