import { useEffect, useRef, useState } from 'react'
import { initializeDatabase } from '../services/storage/db'
import { getClientBinding } from '../services/storage/identity'
import { pruneHistory } from '../services/storage/repositories'
import { useAppStore } from '../stores/appStore'
import { useCatalogStore } from '../stores/catalogStore'
import { useCustomerStore } from '../stores/customerStore'
import { useOrdersStore } from '../stores/ordersStore'
import { useStoreStore } from '../stores/storeStore'
import { readStoreParam } from '../utils/ids'

let bootstrapped = false
let historyTimer: number | null = null

/** How often an app that stays open discards sales and finished orders. */
const HISTORY_PRUNE_INTERVAL_MS = 60 * 60 * 1000

async function pruneHistoryAndRefresh(): Promise<void> {
  try {
    const { orders, sales } = await pruneHistory()
    if (orders + sales === 0) return
    // Keep the store screen in sync when the cleanup runs with the app open.
    const storeId = useOrdersStore.getState().storeId
    if (storeId) await useOrdersStore.getState().load(storeId)
  } catch (error) {
    console.error('[anto-market] history cleanup failed', error)
  }
}

function startHistoryCleanup(): void {
  if (historyTimer !== null) return
  historyTimer = window.setInterval(() => {
    void pruneHistoryAndRefresh()
  }, HISTORY_PRUNE_INTERVAL_MS)
}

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
        // Drop yesterday's sales and finished orders before the first render.
        await pruneHistory().catch((error: unknown) => {
          console.error('[anto-market] history cleanup failed', error)
        })
        await Promise.all([
          useCatalogStore.getState().load(),
          useStoreStore.getState().initialize(),
          useCustomerStore.getState().initialize(),
        ])
        startHistoryCleanup()

        const code = readStoreParam()
        if (code) {
          const previous = getClientBinding()
          useAppStore.getState().setScreen('customer')
          if (previous && previous.storeId !== code) {
            // A link to another store: drop the old binding so the join form
            // can ask for the name. Its cart and orders stay in IndexedDB.
            useCustomerStore.getState().switchStore()
          }
          // The `?store=` code stays in the URL. A device already bound to this
          // store reconnects with its saved name; a new one sees the join form.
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
