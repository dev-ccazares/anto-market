import { Bell, Users } from 'lucide-react'
import { Button } from '../../components/Button'
import { ConnectionBadge } from '../../components/ConnectionBadge'
import { useStoreStore } from '../../stores/storeStore'
import { formatMoney } from '../../utils/format'

interface RemoteBarProps {
  queueCount: number
  salesCount: number
  earned: number
  onNext: () => void
  onOpenProfile: () => void
  nextDisabled: boolean
}

export function RemoteBar({
  queueCount,
  salesCount,
  earned,
  onNext,
  onOpenProfile,
  nextDisabled,
}: RemoteBarProps) {
  const connected = useStoreStore((state) => state.connectedClients.length)
  const hostStatus = useStoreStore((state) => state.hostStatus)

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-3xl border-2 border-white bg-white/70 px-3 py-2.5 shadow-[0_4px_0_#eed8d0] sm:gap-4">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-lilac px-3 py-1.5 text-sm font-black text-[#5b3f8a]">
        <Users size={18} strokeWidth={3} />
        {connected} {connected === 1 ? 'cliente' : 'clientes'}
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-butter px-3 py-1.5 text-sm font-black text-[#7a5a16]">
        <Bell size={18} strokeWidth={3} />
        {queueCount} {queueCount === 1 ? 'pedido' : 'pedidos'}
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f8ee] px-3 py-1.5 text-sm font-black text-[#236d48]">
        ⭐ Ventas: {salesCount} · 💰 {formatMoney(earned)}
      </span>
      <ConnectionBadge
        tone={hostStatus === 'online' ? 'online' : hostStatus === 'connecting' ? 'connecting' : 'offline'}
        label={
          hostStatus === 'online'
            ? 'Lista para recibir pedidos'
            : hostStatus === 'connecting'
              ? 'Preparando conexión'
              : 'Sin conexión de clientes'
        }
      />
      <div className="flex flex-1 justify-end gap-2">
        <Button variant="green" size="sm" onClick={onNext} disabled={nextDisabled || queueCount === 0}>
          🍽️ Siguiente mesa
        </Button>
        <Button variant="soft" size="sm" onClick={onOpenProfile}>
          📱 Código y QR
        </Button>
      </div>
    </div>
  )
}
