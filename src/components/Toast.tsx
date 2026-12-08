import { CheckCircle2, Sparkles, X } from 'lucide-react'
import { TOAST_DURATION_MS, useToastStore } from '../stores/toastStore'

export function Toast() {
  const toast = useToastStore((state) => state.toast)
  const dismissToast = useToastStore((state) => state.dismissToast)

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center lg:bottom-[max(1rem,env(safe-area-inset-bottom))]">
      <div role="status" aria-live="polite" aria-atomic="true" className="w-full max-w-sm">
        {toast && (
          <div
            key={toast.id}
            className="toast-glass pointer-events-auto relative isolate flex animate-fade-up items-center gap-3 overflow-hidden rounded-[1.6rem] border border-white/70 px-3 py-3 text-ink sm:px-4"
          >
            <span
              className="pointer-events-none absolute -right-6 -top-10 -z-10 size-28 rounded-full bg-blush-deep/40 blur-2xl"
              aria-hidden="true"
            />
            <span
              className="grid size-11 shrink-0 place-items-center rounded-2xl border border-white/70 bg-mint/60 text-berry shadow-[inset_0_1px_0_rgb(255_255_255/0.5)]"
              aria-hidden="true"
            >
              <CheckCircle2 size={24} strokeWidth={2.5} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="mb-0.5 flex items-center gap-1 text-[10px] font-black uppercase tracking-[0.18em] text-berry">
                <Sparkles size={12} className="shrink-0" aria-hidden="true" />
                ¡Listo!
              </p>
              <p className="text-sm font-extrabold leading-snug">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Cerrar notificación"
              className="grid size-11 shrink-0 place-items-center rounded-full border border-white/60 bg-white/30 text-ink transition hover:bg-white/55 active:bg-blush/60 focus-visible:outline-berry"
            >
              <X size={18} aria-hidden="true" />
            </button>
            <div
              className="pointer-events-none absolute inset-x-5 bottom-0 h-0.5 overflow-hidden rounded-full bg-berry/10"
              aria-hidden="true"
            >
              <span
                className="toast-countdown block h-full origin-left rounded-full bg-linear-to-r from-rose via-blush-deep to-mint-deep"
                style={{ animationDuration: `${TOAST_DURATION_MS}ms` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
