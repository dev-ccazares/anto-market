import { CheckCircle2, X } from 'lucide-react'
import { useToastStore } from '../stores/toastStore'

export function Toast() {
  const toast = useToastStore((state) => state.toast)
  const dismissToast = useToastStore((state) => state.dismissToast)

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center lg:bottom-[max(1rem,env(safe-area-inset-bottom))]">
      <div role="status" aria-live="polite" aria-atomic="true">
        {toast && (
          <div
            key={toast.id}
            className="pointer-events-auto flex max-w-sm animate-fade-up items-center gap-2 rounded-2xl border-2 border-white bg-mint px-3 py-2 text-sm font-black text-[#236d48] shadow-[0_8px_30px_rgba(87,54,78,0.2)]"
          >
            <CheckCircle2 size={20} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Cerrar notificación"
              className="grid size-11 shrink-0 place-items-center rounded-xl transition hover:bg-white/50"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
