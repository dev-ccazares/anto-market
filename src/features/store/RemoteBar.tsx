import { Bell, QrCode, Star, Users, Wallet } from 'lucide-react'
import { Button } from '../../components/Button'
import { ConnectionBadge } from '../../components/ConnectionBadge'
import { useStoreStore } from '../../stores/storeStore'
import { formatMoney } from '../../utils/format'

interface RemoteBarProps {
  queueCount: number
  salesCount: number
  earned: number
  onOpenProfile: () => void
}

export function RemoteBar({
  queueCount,
  salesCount,
  earned,
  onOpenProfile,
}: RemoteBarProps) {
  const connected = useStoreStore((state) => state.connectedClients.length)
  const hostStatus = useStoreStore((state) => state.hostStatus)

  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-3xl border-2 border-white bg-white/70 p-2 shadow-[0_4px_0_var(--color-shade)] sm:justify-center sm:gap-4 sm:px-3 sm:py-2.5">
      <span className="inline-flex items-center gap-1 rounded-full bg-lilac px-2 py-1 text-xs font-black text-[#5b3f8a] sm:px-3 sm:text-sm">
        <Users size={18} strokeWidth={3} />
        {connected} {connected === 1 ? 'cliente' : 'clientes'}
      </span>
      <span className="inline-flex items-center gap-1 rounded-full bg-butter px-2 py-1 text-xs font-black text-[#7a5a16] sm:px-3 sm:text-sm">
        <Bell size={18} strokeWidth={3} />
        {queueCount} <span className="sr-only sm:not-sr-only">{queueCount === 1 ? 'pedido' : 'pedidos'}</span> en espera
      </span>
      <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f8ee] px-2 py-1 text-xs font-black text-[#236d48] sm:px-3 sm:text-sm">
        <Star size={16} strokeWidth={3} aria-hidden="true" />
        {salesCount} ventas
        <Wallet size={16} strokeWidth={3} aria-hidden="true" />
        {formatMoney(earned)}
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
      <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
        <span className="hidden text-xs font-bold text-ink-soft sm:inline">
          Los pedidos nuevos se atienden solos.
        </span>
        <Button
          variant="soft"
          size="sm"
          onClick={onOpenProfile}
          icon={<QrCode size={18} />}
        >
          Código y QR
        </Button>
      </div>
    </div>
  )
}
