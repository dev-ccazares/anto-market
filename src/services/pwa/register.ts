import { registerSW } from 'virtual:pwa-register'
import { APP_VERSION } from '../../utils/version'
import { Emitter } from '../connection/emitter'

export type PwaEvent =
  | { type: 'need-refresh' }
  | { type: 'offline-ready' }
  | { type: 'error'; message: string }

/** Result of a manual "Buscar actualizaciones" check. */
export type ManualUpdateResult =
  | { status: 'update-available'; version: string | null }
  | { status: 'current'; version: string }
  | { status: 'error'; message: string }

/** How often we look for a new build while the app is visible. */
export const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000
const UPDATE_WAIT_MS = 12_000

const emitter = new Emitter<PwaEvent>()
let registered = false
let updateServiceWorker: ((reloadPage?: boolean) => Promise<void>) | null = null
let registration: ServiceWorkerRegistration | null = null
let checkTimer: number | null = null
let checking = false
let refreshPending = false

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

/** Waits for a freshly installed worker to be parked as `registration.waiting`. */
async function waitForWaitingWorker(target: ServiceWorkerRegistration): Promise<boolean> {
  if (target.waiting) return true

  const startedAt = Date.now()
  let installing = target.installing

  while (Date.now() - startedAt < UPDATE_WAIT_MS) {
    if (target.waiting) return true

    installing = target.installing ?? installing
    if (installing) {
      if (
        installing.state === 'installed' ||
        installing.state === 'redundant' ||
        installing.state === 'activated'
      ) {
        // Let the registration update its `waiting` reference on the next tick.
        await delay(50)
        return Boolean(target.waiting)
      }
    } else if (Date.now() - startedAt > 1500) {
      // `update()` had time to schedule a worker; nothing new was found.
      return false
    }

    await delay(100)
  }

  return Boolean(target.waiting)
}

type PublishedVersion =
  | { ok: true; version: string }
  | { ok: false }

/**
 * Reads the version written to `dist/version.json` at build time. The file is
 * not precached and is requested with `cache: 'no-store'`, so neither the HTTP
 * cache nor the service worker can return a stale value.
 */
async function readPublishedVersion(): Promise<PublishedVersion> {
  try {
    const url = new URL(`${import.meta.env.BASE_URL}version.json`, window.location.origin)
    url.searchParams.set('t', String(Date.now()))
    const response = await fetch(url, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
    })
    if (!response.ok) return { ok: false }

    const data: unknown = await response.json()
    if (typeof data !== 'object' || data === null) return { ok: false }
    const value = (data as { version?: unknown }).version
    return typeof value === 'string' && value.length > 0
      ? { ok: true, version: value }
      : { ok: false }
  } catch {
    return { ok: false }
  }
}

/**
 * Manual update check used by the profile. It compares the deployed
 * `version.json` with the running build and asks the browser for a new worker.
 * It never applies the update itself: the caller decides when it is safe.
 */
export async function checkForPwaUpdateNow(): Promise<ManualUpdateResult> {
  const published = await readPublishedVersion()
  const publishedIsNewer = published.ok && published.version !== APP_VERSION

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return {
      status: 'error',
      message: 'Este navegador no permite buscar actualizaciones desde la app.',
    }
  }

  const target = registration ?? (await navigator.serviceWorker.getRegistration())
  if (!target) {
    return {
      status: 'error',
      message: publishedIsNewer
        ? 'La versión nueva está publicada, pero la app aún no está lista. Recarga la página.'
        : 'La app aún no está lista para actualizarse. Recarga la página.',
    }
  }
  registration = target

  if (!target.waiting) {
    try {
      await target.update()
    } catch {
      // The published version still gives a useful answer.
    }
  }

  const waiting = await waitForWaitingWorker(target)

  if (waiting) {
    return { status: 'update-available', version: published.ok ? published.version : null }
  }

  if (publishedIsNewer) {
    return {
      status: 'error',
      message:
        'Hay una versión nueva publicada, pero el navegador aún no la descargó. Inténtalo otra vez en un momento.',
    }
  }

  if (published.ok) {
    return { status: 'current', version: published.version }
  }

  return {
    status: 'error',
    message: 'No pudimos comprobar la versión publicada. Revisa tu conexión e inténtalo de nuevo.',
  }
}

/** True when a new worker is waiting or `onNeedRefresh` already fired. */
export function hasPendingPwaUpdate(): boolean {
  return refreshPending || Boolean(registration?.waiting)
}

export function registerPwa(): void {
  if (registered || typeof window === 'undefined') return
  registered = true

  updateServiceWorker = registerSW({
    immediate: true,
    onNeedRefresh() {
      refreshPending = true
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
