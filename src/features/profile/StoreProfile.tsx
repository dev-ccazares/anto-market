import { useEffect, useState } from 'react'
import {
  CakeSlice,
  Check,
  Copy,
  DoorClosed,
  DoorOpen,
  Minus,
  Plus,
  QrCode,
  ReceiptText,
  RefreshCw,
  Save,
  Settings,
  Undo2,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { Button } from '../../components/Button'
import { ConnectionBadge } from '../../components/ConnectionBadge'
import { Modal } from '../../components/Modal'
import { ProductArt } from '../../components/ProductArt'
import { ThemeToggle } from '../../components/ThemeToggle'
import { StoreQR } from '../store/StoreQR'
import { hostService } from '../../services/connection/hostService'
import { useAppStore } from '../../stores/appStore'
import { useCatalogStore } from '../../stores/catalogStore'
import { useOrdersStore } from '../../stores/ordersStore'
import { usePwaStore } from '../../stores/pwaStore'
import { useStoreStore } from '../../stores/storeStore'
import { useHasActiveOrders } from '../../hooks/useHasActiveOrders'
import { copyText } from '../../utils/share'
import { formatDate, formatMoney } from '../../utils/format'
import { APP_VERSION } from '../../utils/version'
import { cn } from '../../utils/cn'

type ProfileTab = 'shop' | 'share' | 'clients' | 'sales' | 'products'

export type { ProfileTab }

const tabs: Array<{ id: ProfileTab; label: string; icon: typeof Settings }> = [
  { id: 'shop', label: 'Tienda', icon: Settings },
  { id: 'share', label: 'Compartir', icon: QrCode },
  { id: 'clients', label: 'Clientes', icon: Users },
  { id: 'sales', label: 'Ventas', icon: ReceiptText },
  { id: 'products', label: 'Productos', icon: CakeSlice },
]

interface StoreProfileProps {
  open: boolean
  onClose: () => void
  /** Tab to show when the modal opens. Omit to keep the last visited tab. */
  initialTab?: ProfileTab
}

export function StoreProfile({ open, onClose, initialTab }: StoreProfileProps) {
  const identity = useStoreStore((state) => state.identity)
  const openStore = useStoreStore((state) => state.open)
  const availability = useStoreStore((state) => state.availability)
  const hostStatus = useStoreStore((state) => state.hostStatus)
  const hostDetail = useStoreStore((state) => state.hostDetail)
  const connectedClients = useStoreStore((state) => state.connectedClients)
  const knownClients = useStoreStore((state) => state.knownClients)
  const setName = useStoreStore((state) => state.setName)
  const setChefName = useStoreStore((state) => state.setChefName)
  const setOpen = useStoreStore((state) => state.setOpen)
  const refreshId = useStoreStore((state) => state.refreshId)
  const loadKnownClients = useStoreStore((state) => state.loadKnownClients)

  const products = useCatalogStore((state) => state.products)
  const updatePrice = useCatalogStore((state) => state.updatePrice)
  const toggleAvailable = useCatalogStore((state) => state.toggleAvailable)

  const theme = useAppStore((state) => state.theme)
  const setTheme = useAppStore((state) => state.setTheme)

  const sales = useOrdersStore((state) => state.sales)
  const summary = useOrdersStore((state) => state.summary)
  const refreshSales = useOrdersStore((state) => state.refresh)

  const checkingUpdates = usePwaStore((state) => state.checking)
  const updateCheck = usePwaStore((state) => state.checkResult)
  const checkUpdates = usePwaStore((state) => state.checkNow)
  const resetUpdateCheck = usePwaStore((state) => state.resetCheckResult)
  const hasActiveOrders = useHasActiveOrders()

  const updateMessage = (() => {
    if (checkingUpdates) return 'Buscando una versión nueva…'
    if (!updateCheck) return null
    if (updateCheck.status === 'update-available') {
      return hasActiveOrders
        ? 'Hay una versión nueva. Se instalará cuando termines los pedidos.'
        : 'Hay una versión nueva. Actualizando…'
    }
    if (updateCheck.status === 'current') {
      return `Ya tienes la última versión (${updateCheck.version}).`
    }
    return updateCheck.message
  })()

  const [tab, setTab] = useState<ProfileTab>('shop')
  const [nameDraft, setNameDraft] = useState(identity.name)
  const [chefDraft, setChefDraft] = useState(identity.chefName)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmRefresh, setConfirmRefresh] = useState(false)

  useEffect(() => {
    if (open) {
      // oxlint-disable-next-line react/set-state-in-effect
      setNameDraft(identity.name)
      setChefDraft(identity.chefName)
      setNotice(null)
      setConfirmRefresh(false)
      resetUpdateCheck()
      void loadKnownClients()
    }
  }, [open, identity.name, identity.chefName, loadKnownClients, resetUpdateCheck])

  useEffect(() => {
    if (open && initialTab) {
      // oxlint-disable-next-line react/set-state-in-effect
      setTab(initialTab)
    }
  }, [open, initialTab])

  useEffect(() => {
    if (open && tab === 'sales') void refreshSales()
  }, [open, tab, refreshSales])

  const copyCode = async () => {
    const ok = await copyText(identity.id)
    setNotice(ok ? 'Código copiado.' : 'No se pudo copiar el código.')
  }

  return (
    <Modal open={open} onClose={onClose} title="Perfil de la tienda" size="xl">
      <div className="mb-4 flex flex-wrap gap-1.5 rounded-2xl bg-cream p-1.5">
        {tabs.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-black transition sm:text-sm',
                tab === item.id
                  ? 'bg-white text-berry shadow-[0_3px_0_var(--color-shade)]'
                  : 'text-ink-soft hover:bg-white/60',
              )}
            >
              <Icon size={17} strokeWidth={2.8} className="shrink-0" aria-hidden="true" />
              {item.label}
            </button>
          )
        })}
      </div>

      {tab === 'shop' && (
        <div className="space-y-4">
          <section className="rounded-3xl bg-cream p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="store-name" className="mb-1 block text-sm font-black text-ink-soft">
                  Nombre de la tienda
                </label>
                <input
                  id="store-name"
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value)}
                  maxLength={60}
                  className="min-h-12 w-full rounded-2xl border-2 border-blush-deep bg-white px-4 py-2 font-extrabold outline-none focus:border-focus"
                />
              </div>
              <div>
                <label htmlFor="chef-name" className="mb-1 block text-sm font-black text-ink-soft">
                  Nombre del chef
                </label>
                <input
                  id="chef-name"
                  value={chefDraft}
                  onChange={(event) => setChefDraft(event.target.value)}
                  maxLength={40}
                  className="min-h-12 w-full rounded-2xl border-2 border-blush-deep bg-white px-4 py-2 font-extrabold outline-none focus:border-focus"
                />
              </div>
            </div>
            <p className="mt-2 text-xs font-bold text-ink-soft">
              El nombre del chef se usa también cuando la app habla.
            </p>
            <Button
              variant="green"
              size="sm"
              className="mt-3"
              icon={<Save size={16} />}
              onClick={() => {
                setName(nameDraft)
                setChefName(chefDraft)
                setNotice('Nombres guardados.')
              }}
            >
              Guardar
            </Button>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-3xl bg-[#e6f8ee] p-4">
              <h3 className="mb-2 text-lg font-black text-[#236d48]">Estado del local</h3>
              <p className="mb-3 text-sm font-bold text-[#4b7c62]">
                {openStore
                  ? 'Los clientes pueden pedir ahora.'
                  : 'Los clientes ven “Volveremos pronto”.'}
              </p>
              <div className="flex gap-2">
                <Button
                  variant={openStore ? 'soft' : 'green'}
                  size="sm"
                  block
                  onClick={() => setOpen(true)}
                  disabled={openStore}
                  icon={<DoorOpen size={22} className="shrink-0" aria-hidden="true" />}
                >
                  Abrir tienda
                </Button>
                <Button
                  variant={openStore ? 'danger' : 'soft'}
                  size="sm"
                  block
                  onClick={() => setOpen(false)}
                  disabled={!openStore}
                  icon={<DoorClosed size={22} className="shrink-0" aria-hidden="true" />}
                >
                  Cerrar tienda
                </Button>
              </div>
            </div>

            <div className="rounded-3xl bg-cream p-4">
              <h3 className="text-lg font-black text-berry">Colores de la app</h3>
              <p className="mb-3 text-sm font-bold text-ink-soft">
                Elige el estilo de niña o niño. Se guarda en este dispositivo.
              </p>
              <ThemeToggle value={theme} onChange={setTheme} size="sm" />
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-3xl bg-lilac/60 p-4">
              <h3 className="mb-2 text-lg font-black text-[#5b3f8a]">Conexión de clientes</h3>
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
                    ? 'Servidor de la tienda activo'
                    : hostStatus === 'connecting'
                      ? 'Conectando…'
                      : 'Sin conexión'
                }
              />
              {hostDetail && (
                <p className="mt-2 text-xs font-bold text-ink-soft" aria-live="polite">
                  {hostDetail}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="soft"
                  size="sm"
                  onClick={() => hostService.retryNow()}
                  icon={<RefreshCw size={16} />}
                >
                  Reintentar
                </Button>
                {hostStatus === 'online' ? (
                  <Wifi size={20} className="text-[#236d48]" aria-hidden="true" />
                ) : (
                  <WifiOff size={20} className="text-ink-soft" aria-hidden="true" />
                )}
              </div>
            </div>

            <div className="rounded-3xl bg-butter/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-black text-[#7a5a16]">Código permanente</h3>
                  <p className="text-sm font-bold text-[#7a5a16]/80">
                    Tus clientes lo usan para conectarse.
                  </p>
                </div>
                <span className="rounded-2xl bg-white px-4 py-2 text-3xl font-black tracking-[0.3em] text-berry">
                  {identity.id}
                </span>
                <Button variant="soft" size="sm" onClick={() => void copyCode()} icon={<Copy size={16} />}>
                  Copiar
                </Button>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border-2 border-[#ffd7d7] bg-[#fff7f7] p-4">
            <h3 className="text-lg font-black text-[#8a2f2f]">Refrescar ID de tienda</h3>
            <p className="mt-1 text-sm font-bold text-[#8a2f2f]/80">
              Cambia el código de la tienda. Los clientes deberán vincularse nuevamente.
            </p>
            {!confirmRefresh ? (
              <Button
                variant="danger"
                size="sm"
                className="mt-3"
                onClick={() => setConfirmRefresh(true)}
                icon={<RefreshCw size={16} />}
              >
                Refrescar ID de tienda
              </Button>
            ) : (
              <div className="mt-3 rounded-2xl bg-white p-3">
                <p className="font-black text-[#8a2f2f]">¿Seguro que quieres cambiar el código?</p>
                <p className="mt-1 text-sm font-bold text-ink-soft">
                  El código actual dejará de funcionar. Los clientes deberán escanear el nuevo QR o
                  escribir el nuevo código.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      const next = refreshId()
                      setConfirmRefresh(false)
                      setNotice(`Nuevo código: ${next.id}`)
                    }}
                    icon={<RefreshCw size={16} />}
                  >
                    Sí, cambiar el código
                  </Button>
                  <Button variant="soft" size="sm" onClick={() => setConfirmRefresh(false)} icon={<Undo2 size={16} />}>
                    No, conservar {identity.id}
                  </Button>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-3xl bg-lilac/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-[#5b3f8a]">Aplicación</h3>
                <p className="text-sm font-bold text-ink-soft">
                  Anto Market · versión {APP_VERSION}
                </p>
              </div>
              <Button
                variant="soft"
                size="sm"
                onClick={() => void checkUpdates()}
                disabled={checkingUpdates}
                icon={
                  <RefreshCw size={16} className={checkingUpdates ? 'animate-spin' : undefined} />
                }
              >
                {checkingUpdates ? 'Buscando…' : 'Buscar actualizaciones'}
              </Button>
            </div>
            {updateMessage && (
              <p
                className="mt-2 rounded-2xl bg-white px-3 py-2 text-sm font-black text-ink-soft"
                aria-live="polite"
              >
                {updateMessage}
              </p>
            )}
          </section>

          {notice && (
            <p className="rounded-2xl bg-mint px-4 py-3 text-sm font-black text-[#236d48]" aria-live="polite">
              {notice}
            </p>
          )}

          <p className="text-xs font-bold text-ink-soft">
            Estado interno: {openStore ? 'abierta' : `cerrada (${availability.reason ?? 'manual'})`} ·
            código {identity.id}
          </p>
        </div>
      )}

      {tab === 'share' && <StoreQR storeId={identity.id} storeName={identity.name} />}

      {tab === 'clients' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-3xl bg-[#e6f8ee] p-4">
            <h3 className="mb-3 text-lg font-black text-[#236d48]">
              Conectados ahora ({connectedClients.length})
            </h3>
            {connectedClients.length === 0 ? (
              <p className="text-sm font-bold text-[#4b7c62]">Todavía no hay clientes conectados.</p>
            ) : (
              <ul className="space-y-2">
                {connectedClients.map((client) => (
                  <li
                    key={client.connectionId}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2"
                  >
                    <span className="font-black text-ink">{client.name}</span>
                    <span className="text-sm font-bold text-ink-soft">Mesa {client.table}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="rounded-3xl bg-lilac/60 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-black text-[#5b3f8a]">Clientes conocidos</h3>
              <Button variant="soft" size="sm" onClick={() => void loadKnownClients()} icon={<RefreshCw size={16} />}>
                Actualizar
              </Button>
            </div>
            {knownClients.length === 0 ? (
              <p className="text-sm font-bold text-ink-soft">Aún no hay clientes guardados.</p>
            ) : (
              <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {knownClients.slice(0, 30).map((client) => (
                  <li
                    key={client.key}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2"
                  >
                    <span className="font-black text-ink">{client.name}</span>
                    <span className="text-right text-xs font-bold text-ink-soft">
                      Mesa {client.table}
                      <br />
                      {formatDate(client.lastSeen)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === 'sales' && (
        <div className="space-y-3">
          <p className="rounded-2xl bg-cream px-3 py-2 text-xs font-bold text-ink-soft">
            Guardamos las ventas de las últimas 24 horas.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-3xl bg-butter p-4 text-center">
              <p className="text-sm font-black text-[#7a5a16]">Ventas</p>
              <p className="text-4xl font-black text-[#7a5a16]">{summary.count}</p>
            </div>
            <div className="rounded-3xl bg-mint p-4 text-center">
              <p className="text-sm font-black text-[#236d48]">Ganado</p>
              <p className="text-4xl font-black text-[#236d48]">{formatMoney(summary.total)}</p>
            </div>
          </div>
          {sales.length === 0 ? (
            <p className="rounded-3xl bg-cream p-4 text-center font-bold text-ink-soft">
              Aún no hay ventas. ¡A cocinar!
            </p>
          ) : (
            <ul className="max-h-[45svh] space-y-2 overflow-y-auto pr-1">
              {sales.slice(0, 50).map((sale) => (
                <li key={sale.id} className="rounded-2xl bg-cream px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-ink">{formatDate(sale.createdAt)}</span>
                    <span className="text-lg font-black text-berry">{formatMoney(sale.total)}</span>
                  </div>
                  <p className="text-xs font-bold text-ink-soft">
                    {sale.items.map((item) => `${item.quantity}× ${item.name}`).join(' · ')}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'products' && (
        <div className="space-y-2">
          <p className="rounded-2xl bg-cream px-3 py-2 text-sm font-bold text-ink-soft">
            Ajusta precios y disponibilidad. Los cambios se envían a los clientes conectados.
          </p>
          <ul className="max-h-[52svh] space-y-2 overflow-y-auto pr-1">
            {products.map((product) => (
              <li
                key={product.id}
                className="flex flex-wrap items-center gap-2 rounded-2xl bg-cream px-3 py-2"
              >
                <ProductArt art={product.art} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black text-ink">{product.name}</p>
                  <p className="text-xs font-bold text-ink-soft">
                    {product.available ? 'Disponible' : 'Agotado'}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="danger"
                    size="sm"
                    aria-label={`Bajar precio de ${product.name}`}
                    onClick={() => void updatePrice(product.id, product.price - 1)}
                    disabled={product.price <= 0}
                    icon={<Minus size={18} strokeWidth={3} />}
                  />
                  <span className="min-w-12 text-center text-lg font-black text-berry">
                    {formatMoney(product.price)}
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    aria-label={`Subir precio de ${product.name}`}
                    onClick={() => void updatePrice(product.id, product.price + 1)}
                    icon={<Plus size={18} strokeWidth={3} />}
                  />
                </div>
                <Button
                  variant={product.available ? 'green' : 'soft'}
                  size="sm"
                  onClick={() => void toggleAvailable(product.id)}
                  icon={product.available ? <Check size={16} /> : <X size={16} />}
                >
                  {product.available ? 'Sí hay' : 'No hay'}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  )
}
