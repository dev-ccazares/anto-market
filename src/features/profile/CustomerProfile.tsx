import { useEffect, useState } from 'react'
import { LogOut, RefreshCw, Save } from 'lucide-react'
import { Button } from '../../components/Button'
import { ConnectionBadge } from '../../components/ConnectionBadge'
import { Modal } from '../../components/Modal'
import { useCustomerStore } from '../../stores/customerStore'
import { clearStoreParam } from '../../utils/ids'

export function CustomerProfile({ open, onClose }: { open: boolean; onClose: () => void }) {
  const binding = useCustomerStore((state) => state.binding)
  const identity = useCustomerStore((state) => state.identity)
  const connectionStatus = useCustomerStore((state) => state.connectionStatus)
  const sessionId = useCustomerStore((state) => state.sessionId)
  const updateProfile = useCustomerStore((state) => state.updateProfile)
  const switchStore = useCustomerStore((state) => state.switchStore)
  const manualReconnect = useCustomerStore((state) => state.manualReconnect)

  const [name, setName] = useState(binding?.name ?? 'Amiguito')
  const [table, setTable] = useState(binding?.table ?? 1)
  const [confirmSwitch, setConfirmSwitch] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    // oxlint-disable-next-line react/set-state-in-effect
    setName(binding?.name ?? 'Amiguito')
    setTable(binding?.table ?? 1)
    setConfirmSwitch(false)
    setNotice(null)
  }, [open, binding?.name, binding?.table])

  if (!binding) return null

  return (
    <Modal open={open} onClose={onClose} title="Mi perfil" size="md">
      <div className="space-y-4">
        <section className="rounded-3xl bg-cream p-4">
          <h3 className="text-lg font-black text-berry">Mi nombre y mi mesa</h3>
          <div className="mt-2 grid gap-3 sm:grid-cols-[1fr_110px]">
            <div>
              <label htmlFor="profile-name" className="block text-sm font-black text-ink-soft">
                Nombre
              </label>
              <input
                id="profile-name"
                value={name}
                onChange={(event) => setName(event.target.value.slice(0, 40))}
                className="mt-1 min-h-12 w-full rounded-2xl border-2 border-blush-deep bg-white px-3 py-2 font-extrabold outline-none focus:border-[#8c54bd]"
              />
            </div>
            <div>
              <label htmlFor="profile-table" className="block text-sm font-black text-ink-soft">
                Mesa
              </label>
              <input
                id="profile-table"
                type="number"
                min={1}
                max={99}
                value={table}
                onChange={(event) => setTable(Number(event.target.value) || 1)}
                className="mt-1 min-h-12 w-full rounded-2xl border-2 border-blush-deep bg-white px-3 py-2 text-center font-extrabold outline-none focus:border-[#8c54bd]"
              />
            </div>
          </div>
          <Button
            variant="green"
            className="mt-3"
            onClick={() => {
              updateProfile(name, table)
              setNotice('Perfil guardado.')
            }}
            icon={<Save size={18} />}
          >
            Guardar
          </Button>
        </section>

        <section className="rounded-3xl bg-lilac/60 p-4">
          <h3 className="text-lg font-black text-[#5b3f8a]">Mi tienda</h3>
          <p className="mt-1 text-xl font-black text-ink">{binding.storeName}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="rounded-xl bg-white px-3 py-1 text-lg font-black tracking-[0.25em] text-berry">
              {binding.storeId}
            </span>
            <ConnectionBadge
              tone={
                connectionStatus === 'connected'
                  ? 'online'
                  : connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
                    ? 'connecting'
                    : connectionStatus === 'rejected'
                      ? 'error'
                      : 'offline'
              }
              label={
                connectionStatus === 'connected'
                  ? 'Conectado'
                  : connectionStatus === 'connecting'
                    ? 'Conectando'
                    : connectionStatus === 'reconnecting'
                      ? 'Reconectando'
                      : connectionStatus === 'rejected'
                        ? 'Sesión rechazada'
                        : 'Sin conexión'
              }
            />
          </div>
          <Button
            variant="soft"
            size="sm"
            className="mt-3"
            onClick={manualReconnect}
            icon={<RefreshCw size={16} />}
          >
            Reconectar ahora
          </Button>
        </section>

        <section className="rounded-3xl bg-white p-4 text-xs font-bold text-ink-soft">
          <p>Cliente: {identity.id.slice(0, 8)}…</p>
          <p>Sesión: {sessionId ? `${sessionId.slice(0, 8)}…` : 'nueva al conectar'}</p>
          <p className="mt-1">
            Tu identidad vive en este dispositivo y no depende de la conexión.
          </p>
        </section>

        {notice && (
          <p className="rounded-2xl bg-mint px-3 py-2 text-center text-sm font-black text-[#236d48]" aria-live="polite">
            {notice}
          </p>
        )}

        <section className="rounded-3xl border-2 border-[#ffd7d7] bg-[#fff7f7] p-4">
          <h3 className="text-lg font-black text-[#8a2f2f]">Cambiar de tienda</h3>
          <p className="mt-1 text-sm font-bold text-[#8a2f2f]/80">
            Tendrás que escribir o escanear el código de la nueva tienda.
          </p>
          {!confirmSwitch ? (
            <Button
              variant="danger"
              size="sm"
              className="mt-2"
              onClick={() => setConfirmSwitch(true)}
              icon={<LogOut size={16} />}
            >
              Cambiar de tienda
            </Button>
          ) : (
            <div className="mt-2 rounded-2xl bg-white p-3">
              <p className="font-black text-[#8a2f2f]">¿Seguro que quieres cambiar?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    clearStoreParam()
                    switchStore()
                    onClose()
                  }}
                >
                  Sí, cambiar
                </Button>
                <Button variant="soft" size="sm" onClick={() => setConfirmSwitch(false)}>
                  No, quedarme
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Modal>
  )
}
