import { RefreshCw, Store, Sun } from 'lucide-react'
import type { ClientConnectionStatus, StoreAvailability } from '../../types/identity'
import { Button } from '../../components/Button'
import { ConnectionBadge } from '../../components/ConnectionBadge'
import { useAppStore } from '../../stores/appStore'
import { useCustomerStore } from '../../stores/customerStore'
import { genderCopy } from '../../utils/gender'

interface StoreStatusBannerProps {
  availability: StoreAvailability
  connectionStatus: ClientConnectionStatus
  onReconnect: () => void
}

export function StoreStatusBanner({
  availability,
  connectionStatus,
  onReconnect,
}: StoreStatusBannerProps) {
  const connecting = connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
  const open = availability.open && connectionStatus === 'connected'
  const storeName = useCustomerStore((state) => state.storeName)
  const chefName = useCustomerStore((state) => state.chefName)
  const storeTheme = useCustomerStore((state) => state.storeTheme)
  const deviceTheme = useAppStore((state) => state.theme)
  const { welcome } = genderCopy(deviceTheme)
  const { our } = genderCopy(storeTheme)

  if (open) {
    return (
      <section className="flex items-center justify-center gap-2 rounded-2xl border-2 border-white bg-gradient-to-r from-[#d9f4e7] to-[#bcebc9] px-3 py-2 text-center shadow-[0_4px_0_#86c99b] sm:px-4">
        <Sun size={18} className="shrink-0 text-[#236d48]" strokeWidth={2.6} />
        <p className="text-sm font-black leading-tight text-[#236d48] sm:text-base">
          ¡{welcome} a {storeName}!{' '}
          <span className="font-extrabold text-[#4b7c62]">Estamos listos para atenderte.</span>
        </p>
      </section>
    )
  }

  return (
    <section className="rounded-2xl border-2 border-white bg-gradient-to-r from-lilac to-blush-soft px-3 py-3 text-center shadow-[0_4px_0_var(--color-lilac-deep)] sm:px-4">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="grid size-9 place-items-center rounded-full bg-white/80 text-[#5b3f8a]">
          <Store size={20} strokeWidth={2.6} />
        </span>
        <h2 className="text-base font-black text-[#5b3f8a] sm:text-lg">¡Volveremos pronto!</h2>
      </div>
      <p className="mt-1 text-sm font-extrabold text-[#6d568c]">{our} chef {chefName} está descansando.</p>
      <p className="mx-auto mt-1 max-w-md text-xs font-bold text-[#6d568c]/80">
        Puedes mirar el menú y guardar tu carrito. Intentaremos reconectar automáticamente.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <ConnectionBadge
          tone={connecting ? 'connecting' : connectionStatus === 'offline' ? 'offline' : 'closed'}
          label={
            connecting
              ? 'Reconectando…'
              : connectionStatus === 'offline'
                ? 'Sin internet'
                : 'Tienda cerrada'
          }
        />
        <Button variant="soft" size="sm" onClick={onReconnect} icon={<RefreshCw size={16} />}>
          Reconectar
        </Button>
      </div>
    </section>
  )
}
