import { registerSW } from 'virtual:pwa-register'
import { Emitter } from '../connection/emitter'

export type PwaEvent =
  | { type: 'need-refresh' }
  | { type: 'offline-ready' }
  | { type: 'error'; message: string }

const emitter = new Emitter<PwaEvent>()
let registered = false
let updateServiceWorker: ((reloadPage?: boolean) => Promise<void>) | null = null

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
    onRegisterError(error: unknown) {
      emitter.emit({
        type: 'error',
        message: error instanceof Error ? error.message : 'No se pudo registrar la PWA.',
      })
    },
  })
}

export function subscribePwa(listener: (event: PwaEvent) => void): () => void {
  return emitter.on(listener)
}

export function applyPwaUpdate(): void {
  if (!updateServiceWorker) return
  void updateServiceWorker(true)
}
