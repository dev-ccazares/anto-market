import { Settings, Wifi, WifiOff } from 'lucide-react'
import { BrandMark } from '../../components/Brand'
import { Button } from '../../components/Button'
import { ConnectionBadge } from '../../components/ConnectionBadge'
import { Signature } from '../../components/Signature'
import { SoundButton } from '../../components/SoundButton'
import { useStoreStore } from '../../stores/storeStore'

export function StoreHeader({ onOpenProfile }: { onOpenProfile: () => void }) {
  const identity = useStoreStore((state) => state.identity)
  const open = useStoreStore((state) => state.open)
  const hostStatus = useStoreStore((state) => state.hostStatus)

  return (
    <header className="safe-top sticky top-0 z-20 bg-blush/90 px-3 py-2 backdrop-blur sm:px-5">
      <div className="mx-auto max-w-7xl">
        <Signature className="justify-start pb-0.5" />
        <div className="flex items-center gap-3">
          <BrandMark size="sm" className="hidden sm:grid" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-black leading-tight text-berry sm:text-2xl">
              {identity.name}
            </h1>
            <p className="hidden text-xs font-extrabold text-ink-soft sm:block">
              ¡Pequeñas manos, grandes sabores!
            </p>
          </div>
          <ConnectionBadge
            tone={open ? 'online' : 'closed'}
            label={open ? 'Tienda abierta' : 'Tienda cerrada'}
            className="hidden xs:inline-flex sm:inline-flex"
          />
          <ConnectionBadge
            tone={
              hostStatus === 'online'
                ? 'online'
                : hostStatus === 'connecting'
                  ? 'connecting'
                  : 'offline'
            }
            label={
              hostStatus === 'online'
                ? 'Conectada'
                : hostStatus === 'connecting'
                  ? 'Conectando'
                  : 'Sin señal'
            }
            className="hidden lg:inline-flex"
          />
          <SoundButton compact />
          <Button
            variant="soft"
            size="md"
            onClick={onOpenProfile}
            aria-label="Perfil de la tienda"
            className="shrink-0"
            icon={<Settings size={24} />}
          >
            <span className="hidden sm:inline">Perfil</span>
          </Button>
          {hostStatus === 'online' ? (
            <Wifi className="hidden size-5 text-[#236d48] sm:block" aria-hidden="true" />
          ) : (
            <WifiOff className="hidden size-5 text-ink-soft sm:block" aria-hidden="true" />
          )}
        </div>
      </div>
    </header>
  )
}
