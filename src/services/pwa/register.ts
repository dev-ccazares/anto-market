import { registerSW } from 'virtual:pwa-register'
import { Emitter } from '../connection/emitter'

export type PwaEvent =
  | { type: 'need-refresh' }
  | { type: 'offline-ready' }
  | { type: 'error'; message: string }

/** How often we look for a new build while the app is visible. */
export const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000

const emitter = new Emitter<PwaEvent>()
let registered = false
let updateServiceWorker: ((reloadPage?: boolean) => Promise<void>) | null = null
let registration: ServiceWorkerRegistration | null = null
let checkTimer: number | null = null
let checking = false

function startPeriodicChecks(): void {
  if (checkTimer !== null || typeof window === 'undefined') return
  if (document.visibilityState !== 'visible') return
  checkTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') void checkForUpdate()
  }, UPDATE_CHECK_INTERVAL_MS)
}

function stopPeriodicChecks(): void {
  if (checkTimer === null) return
  window.clearInterval(checkTimer)
  checkTimer = null
}

/**
 * Asks the browser to fetch `sw.js` again. The service worker itself decides
 * whether the build changed; a new waiting worker fires `onNeedRefresh`.
 */
async function checkForUpdate(): Promise<void> {
  if (checking) return
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return

  checking = true
  try {
    const target = registration ?? (await navigator.serviceWorker.getRegistration())
    if (!target) return
    registration = target
    await target.update()
  } catch (error) {
    // Offline or flaky networks must not break the app; the next check retries.
    console.warn('[anto-market] no se pudo comprobar la actualización', error)
  } finally {
    checking = false
  }
}

function handleVisibilityChange(): void {
  if (document.visibilityState === 'visible') {
    startPeriodicChecks()
    void checkForUpdate()
  } else {
    stopPeriodicChecks()
  }
}

function handleOnline(): void {
  void checkForUpdate()
}

function handlePageShow(): void {
  void checkForUpdate()
}

export function registerPwa(): void {
  if (registered || typeof window === 'undefined') return
  registered = true

  updateServiceWorker = registerSW({
    immediate: true,
    onNeedRefresh() {
      emitter.emit({ type: 'need-refresh' })
    },
    onOfflineReady() {
      emitter.emit({ type: 'offline-ready' })
    },
    onRegisteredSW(_swUrl, swRegistration) {
      registration = swRegistration ?? null
      startPeriodicChecks()
      void checkForUpdate()
    },
    onRegisterError(error: unknown) {
      emitter.emit({
        type: 'error',
        message: error instanceof Error ? error.message : 'No se pudo registrar la PWA.',
      })
    },
  })

  window.addEventListener('online', handleOnline)
  window.addEventListener('pageshow', handlePageShow)
  document.addEventListener('visibilitychange', handleVisibilityChange)
}

export function subscribePwa(listener: (event: PwaEvent) => void): () => void {
  return emitter.on(listener)
}

export function applyPwaUpdate(): void {
  if (!updateServiceWorker) return
  void updateServiceWorker(true)
}
