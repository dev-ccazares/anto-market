import { RefreshCw, Store, Sun } from 'lucide-react'
import type { ClientConnectionStatus, StoreAvailability } from '../../types/identity'
import { Button } from '../../components/Button'
import { ConnectionBadge } from '../../components/ConnectionBadge'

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

  if (open) {
    return (
      <section className="rounded-[2rem] border-4 border-white bg-gradient-to-r from-[#d9f4e7] to-[#bcebc9] px-4 py-4 text-center shadow-[0_6px_0_#86c99b] sm:px-6">
        <div className="mx-auto mb-1 grid size-12 place-items-center rounded-full bg-white/80 text-[#236d48]">
          <Sun size={28} strokeWidth={2.6} />
        </div>
        <h2 className="text-xl font-black text-[#236d48] sm:text-2xl">
          ¡Bienvenido a Anto Market!
        </h2>
        <p className="font-extrabold text-[#4b7c62]">Estamos listos para atenderte.</p>
        <ConnectionBadge tone="online" label="Tienda abierta" className="mt-2" />
      </section>
    )
  }

  return (
    <section className="rounded-[2rem] border-4 border-white bg-gradient-to-r from-[#eae1ff] to-[#ffe1ee] px-4 py-4 text-center shadow-[0_6px_0_#d6c8f2] sm:px-6">
      <div className="mx-auto mb-1 grid size-12 place-items-center rounded-full bg-white/80 text-[#5b3f8a]">
        <Store size={28} strokeWidth={2.6} />
      </div>
      <h2 className="text-xl font-black text-[#5b3f8a] sm:text-2xl">¡Volveremos pronto!</h2>
      <p className="font-extrabold text-[#6d568c]">Nuestra chef está descansando.</p>
      <p className="mx-auto mt-1 max-w-md text-sm font-bold text-[#6d568c]/80">
        Puedes mirar el menú y guardar tu carrito. Intentaremos reconectar automáticamente.
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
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
