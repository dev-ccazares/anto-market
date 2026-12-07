import { useEffect, useRef, useState } from 'react'
import { initializeDatabase } from '../services/storage/db'
import { getClientBinding } from '../services/storage/identity'
import { useAppStore } from '../stores/appStore'
import { useCatalogStore } from '../stores/catalogStore'
import { useCustomerStore } from '../stores/customerStore'
import { useStoreStore } from '../stores/storeStore'
import { clearStoreParam, readStoreParam } from '../utils/ids'

let bootstrapped = false

/**
 * Loads the database, seeds the menu and restores permanent identities before
 * the first screen is shown. A `?store=` link connects the customer
 * automatically with their previous name/table when available.
 */
export function useBootstrap(): boolean {
  const [ready, setReady] = useState(bootstrapped)
  const started = useRef(false)

  useEffect(() => {
    if (started.current || bootstrapped) return
    started.current = true
    void (async () => {
      try {
        await initializeDatabase()
        await Promise.all([
          useCatalogStore.getState().load(),
          useStoreStore.getState().initialize(),
          useCustomerStore.getState().initialize(),
        ])

        const code = readStoreParam()
        if (code) {
          const previous = getClientBinding()
          useAppStore.getState().setScreen('customer')
          if (!previous || previous.storeId !== code) {
            await useCustomerStore.getState().joinStore({
              storeId: code,
              name: previous?.name ?? 'Amiguito',
              table: previous?.table ?? 1,
            })
          }
          clearStoreParam()
        }
      } catch (error) {
        console.error('[anto-market] initialization failed', error)
      } finally {
        bootstrapped = true
        setReady(true)
      }
    })()
  }, [])

  return ready
}
