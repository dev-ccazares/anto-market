import { useEffect, useRef } from 'react'
import { hostService } from '../services/connection/hostService'
import { speechService } from '../services/audio/speech'
import { playBell } from '../services/audio/sounds'
import { useAppStore } from '../stores/appStore'
import { useCatalogStore } from '../stores/catalogStore'
import { useOrdersStore } from '../stores/ordersStore'
import { useStoreStore } from '../stores/storeStore'
import { customerLabel } from '../utils/labels'

/**
 * Connects the store React screen to the framework-independent host service.
 * The host service itself is a singleton, so StrictMode renders cannot create
 * duplicate PeerJS instances.
 */
export function useHostConnection(active: boolean): void {
  const storeId = useStoreStore((state) => state.identity.id)
  // Null until the first snapshot so already-connected customers are not
  // announced again when the store screen reloads.
  const knownClients = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!active || !storeId) return

    hostService.start({
      storeId,
      getStoreName: () => useStoreStore.getState().identity.name,
      getChefName: () => useStoreStore.getState().identity.chefName,
      getTheme: () => useAppStore.getState().theme ?? 'girl',
      getAvailability: () => useStoreStore.getState().availability,
      getMenu: () => useCatalogStore.getState().products,
    })

    void useOrdersStore.getState().load(storeId)

    const unsubscribe = hostService.on((event) => {
      switch (event.type) {
        case 'status':
          useStoreStore.getState().setHostStatus(event.status, event.detail)
          break
        case 'clients': {
          const previous = knownClients.current
          const currentIds = new Set(event.clients.map((client) => client.clientId))
          const joined = previous
            ? event.clients.filter((client) => !previous.has(client.clientId))
            : []
          knownClients.current = currentIds
          useStoreStore.getState().setConnectedClients(event.clients)
          void useStoreStore.getState().loadKnownClients()
          if (joined.length > 0 && useAppStore.getState().soundEnabled) {
            // "Mesa 2 Papi" / "Mesa 4" when a customer sits down.
            const labels = joined.map((client) =>
              customerLabel({ table: client.table, name: client.name }),
            )
            // Do not cut off the order currently being read: queue the
            // announcement behind it.
            speechService.speak(`${labels.join(' y ')}.`)
          }
          break
        }
        case 'order': {
          const orders = useOrdersStore.getState()
          // The order that is already being prepared keeps the voice; a new
          // one waits in the queue and is announced when it is promoted.
          const busy = Boolean(orders.currentOrder)
          orders.addRemoteOrder(event.order)
          if (useAppStore.getState().soundEnabled) {
            playBell()
            if (busy) {
              speechService.speak(
                `${customerLabel(event.order)} tiene un pedido nuevo.`,
                { interrupt: true },
              )
            }
          }
          break
        }
        case 'error':
          useStoreStore
            .getState()
            .setHostStatus(hostService.getStatus(), event.message)
          break
        default:
          break
      }
    })

    const unsubscribeTheme = useAppStore.subscribe((state, previous) => {
      if (state.theme !== previous.theme) hostService.broadcastProfile()
    })
    const unsubscribeProfile = useStoreStore.subscribe((state, previous) => {
      if (
        state.identity.id === storeId &&
        (state.identity.name !== previous.identity.name ||
          state.identity.chefName !== previous.identity.chefName)
      ) {
        hostService.broadcastProfile()
      }
    })

    return () => {
      unsubscribe()
      unsubscribeTheme()
      unsubscribeProfile()
      knownClients.current = null
      // StrictMode remounts effects while the screen is still "store". Only
      // stop the host when the user really leaves the store screen.
      window.setTimeout(() => {
        if (useAppStore.getState().screen !== 'store') hostService.stop()
      }, 350)
    }
  }, [active, storeId])
}
