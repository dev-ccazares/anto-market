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
 * the first screen is shown. A `?store=` link reconnects a device already bound
 * to that store; otherwise it opens the join form with the code filled so the
 * customer writes their name. The store assigns the table.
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
          if (previous && previous.storeId === code) {
            // This device already knows this store: reconnect with its name.
            clearStoreParam()
          } else if (previous) {
            // A link to another store: drop the old binding so the join form
            // can ask for the name. Its cart and orders stay in IndexedDB.
            useCustomerStore.getState().switchStore()
          }
          // Without a previous binding the `?store=` code is kept so the join
          // form can fill it and ask for the name instead of joining silently.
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
