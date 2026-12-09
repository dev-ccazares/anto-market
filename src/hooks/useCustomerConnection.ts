import { useEffect, useRef } from 'react'
import { DEFAULT_CHEF_NAME } from '../data/products'
import { clientService } from '../services/connection/clientService'
import { playBell, playSuccess } from '../services/audio/sounds'
import { speechService } from '../services/audio/speech'
import { useAppStore } from '../stores/appStore'
import { useCustomerStore } from '../stores/customerStore'
import { saveClientBinding } from '../services/storage/identity'
import { genderCopy } from '../utils/gender'

/**
 * Bridges the customer connection service with the React store. It also owns
 * the outbox retry timer and all audible feedback for the customer.
 */
export function useCustomerConnection(): void {
  const screen = useAppStore((state) => state.screen)
  const binding = useCustomerStore((state) => state.binding)
  const storeId = binding?.storeId ?? null
  const identityId = useCustomerStore((state) => state.identity.id)
  const lastOpen = useRef<boolean | null>(null)

  useEffect(() => {
    if (screen !== 'customer' || !storeId) {
      clientService.stop()
      return
    }

    const state = useCustomerStore.getState()
    clientService.start({
      storeId,
      clientId: state.identity.id,
      token: state.identity.token,
      sessionId: state.binding?.sessionId ?? null,
      name: state.binding?.name ?? 'Amiguito',
      table: state.binding?.table ?? 1,
    })

    const speakIfSound = (text: string, interrupt = false) => {
      if (useAppStore.getState().soundEnabled) speechService.speak(text, { interrupt })
    }

    const sayOpen = (storeName: string) => {
      const { welcome } = genderCopy(useAppStore.getState().theme)
      speakIfSound(`¡${welcome} a ${storeName}! Estamos listos para atenderte.`, true)
    }

    const sayClosed = (chef: string) => {
      const state = useCustomerStore.getState()
      const { our } = genderCopy(state.storeTheme)
      speakIfSound(`¡Volveremos pronto! ${our} chef ${chef} está descansando.`, true)
    }

    const unsubscribe = clientService.on((event) => {
      const current = useCustomerStore.getState()
      switch (event.type) {
        case 'status':
          current.setConnectionStatus(event.status)
          break
        case 'welcome': {
          current.setStoreName(event.storeName)
          current.setChefName(event.chefName ?? DEFAULT_CHEF_NAME)
          current.setStoreTheme(event.theme ?? current.storeTheme)
          current.setAvailability(event.availability)
          current.setMenu(event.menu)
          const synced = current.mergeServerOrders(event.orders)
          const bindingNow = useCustomerStore.getState().binding
          if (bindingNow) {
            const next = {
              ...bindingNow,
              storeName: event.storeName,
              name: event.name,
              table: event.table,
              sessionId: event.sessionId,
            }
            saveClientBinding(next)
            useCustomerStore.setState({
              binding: next,
              sessionId: event.sessionId,
              customerName: event.name,
              table: event.table,
            })
          }
          void synced.then(() => {
            if (useCustomerStore.getState().binding?.storeId === storeId) return current.resendOutbox()
          })
          if (lastOpen.current === null) {
            lastOpen.current = event.availability.open
            if (event.availability.open) {
              sayOpen(event.storeName)
            } else {
              sayClosed(event.chefName ?? DEFAULT_CHEF_NAME)
            }
          }
          break
        }
        case 'store-profile':
          current.setStoreName(event.profile.storeName)
          if (event.profile.chefName !== undefined) current.setChefName(event.profile.chefName)
          if (event.profile.theme !== undefined) current.setStoreTheme(event.profile.theme)
          break
        case 'availability': {
          current.setAvailability(event.availability)
          if (lastOpen.current !== null && lastOpen.current !== event.availability.open) {
            lastOpen.current = event.availability.open
            if (event.availability.open) {
              playBell()
              sayOpen(current.storeName)
            } else {
              sayClosed(current.chefName)
            }
          } else {
            lastOpen.current = event.availability.open
          }
          break
        }
        case 'menu':
          current.setMenu(event.menu)
          break
        case 'orders':
          current.mergeServerOrders(event.orders)
          break
        case 'order-ack':
          current.applyOrder(event.order)
          playSuccess()
          speakIfSound(`${current.chefName} recibió tu pedido. ¡Gracias!`, true)
          break
        case 'order-update':
          current.applyOrder(event.order)
          break
        case 'order-ready':
          current.applyOrderStatus(event.orderId, event.status)
          if (event.status === 'delivered') {
            playSuccess()
            speakIfSound('¡Gracias por tu compra!', true)
          } else {
            playBell()
            speakIfSound('¡Tu pedido está listo!', true)
          }
          break
        case 'order-cancelled':
          current.applyOrderCancelled(event.orderId)
          speakIfSound('La tienda canceló el pedido.', true)
          break
        case 'rejected':
          current.handleRejected(event.reason)
          speakIfSound('No pudimos reconocer tu sesión. Vuelve a vincularte.', true)
          break
        case 'error':
          if (event.code === 'table_busy' && event.orderId) {
            // The store refused this order because the table already had one.
            // Free the outbox and give the customer their items back.
            void current.rejectBusyOrder(event.orderId, event.message)
          } else {
            current.setError(event.message)
          }
          break
        default:
          break
      }
    })

    const retryTimer = window.setInterval(() => {
      const current = useCustomerStore.getState()
      if (current.connectionStatus === 'connected' && current.outboxCount > 0) {
        void current.resendOutbox()
      }
    }, 7_000)

    return () => {
      unsubscribe()
      window.clearInterval(retryTimer)
      window.setTimeout(() => {
        if (useAppStore.getState().screen !== 'customer') clientService.stop()
      }, 350)
    }
  }, [screen, storeId, identityId])
}
