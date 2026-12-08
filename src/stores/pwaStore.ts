import { create } from 'zustand'
import {
  checkForPwaUpdateNow,
  hasPendingPwaUpdate,
  subscribePwa,
  type ManualUpdateResult,
} from '../services/pwa/register'

interface PwaState {
  needRefresh: boolean
  offlineReady: boolean
  checking: boolean
  checkResult: ManualUpdateResult | null
  updateRequested: boolean
  initialize: () => void
  checkNow: () => Promise<ManualUpdateResult>
  requestUpdate: () => void
  resetCheckResult: () => void
}

let initialized = false

export const usePwaStore = create<PwaState>((set, get) => ({
  needRefresh: false,
  offlineReady: false,
  checking: false,
  checkResult: null,
  updateRequested: false,

  initialize: () => {
    if (initialized) return
    initialized = true
    subscribePwa((event) => {
      if (event.type === 'need-refresh') set({ needRefresh: true })
      if (event.type === 'offline-ready') set({ offlineReady: true })
    })
    // `onNeedRefresh` may have fired before this subscription (for example a
    // worker already waiting when the page loaded).
    if (hasPendingPwaUpdate()) set({ needRefresh: true })
  },

  checkNow: async () => {
    if (get().checking) {
      return { status: 'error', message: 'Ya estamos buscando actualizaciones.' }
    }

    set({ checking: true, checkResult: null })

    let result: ManualUpdateResult
    try {
      result = await checkForPwaUpdateNow()
    } catch {
      result = {
        status: 'error',
        message: 'No pudimos comprobar la actualización. Inténtalo de nuevo.',
      }
    }

    if (result.status === 'update-available') {
      // The App defers the reload while an order is still open.
      set({ checking: false, checkResult: result, needRefresh: true, updateRequested: true })
    } else {
      set({ checking: false, checkResult: result })
    }

    return result
  },

  requestUpdate: () => set({ updateRequested: true }),
  resetCheckResult: () => set({ checkResult: null }),
}))
