import { useState } from 'react'
import { Bell, Minus, Plus, Receipt, RefreshCw, Settings, ShoppingCart, Trash2, UtensilsCrossed } from 'lucide-react'
import { BrandMark } from '../../components/Brand'
import { Button } from '../../components/Button'
import { ConnectionBadge } from '../../components/ConnectionBadge'
import { ProductArt } from '../../components/ProductArt'
import { SoundButton } from '../../components/SoundButton'
import { ProductGrid } from '../catalog/ProductGrid'
import { CustomerOrders } from './CustomerOrders'
import { CustomerProfile } from '../profile/CustomerProfile'
import { JoinStore } from './JoinStore'
import { StoreStatusBanner } from './StoreStatusBanner'
import { useCustomerConnection } from '../../hooks/useCustomerConnection'
import { useAppStore } from '../../stores/appStore'
import { useCustomerStore } from '../../stores/customerStore'
import { isOpenOrder } from '../../types/orders'
import { orderTotalFromCart } from '../../services/orders/orderLogic'
import { playPop } from '../../services/audio/sounds'
import { formatMoney } from '../../utils/format'

export function CustomerScreen() {
  useCustomerConnection()

  const binding = useCustomerStore((state) => state.binding)
  const storeName = useCustomerStore((state) => state.storeName)
  const connectionStatus = useCustomerStore((state) => state.connectionStatus)
  const availability = useCustomerStore((state) => state.availability)
  const menu = useCustomerStore((state) => state.menu)
  const cart = useCustomerStore((state) => state.cart)
  const orders = useCustomerStore((state) => state.orders)
  const outboxCount = useCustomerStore((state) => state.outboxCount)
  const customerName = useCustomerStore((state) => state.customerName)
  const table = useCustomerStore((state) => state.table)
  const errorMessage = useCustomerStore((state) => state.errorMessage)
  const addToCart = useCustomerStore((state) => state.addToCart)
  const setQuantity = useCustomerStore((state) => state.setQuantity)
  const clearCart = useCustomerStore((state) => state.clearCart)
  const sendCart = useCustomerStore((state) => state.sendCart)
  const manualReconnect = useCustomerStore((state) => state.manualReconnect)
  const switchStore = useCustomerStore((state) => state.switchStore)

  const [profileOpen, setProfileOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  if (!binding) {
    return (
      <div className="min-h-svh px-3 pb-6">
        <JoinStore />
      </div>
    )
  }

  const cartEntries = Object.entries(cart)
    .map(([productId, quantity]) => {
      const product = menu.find((item) => item.id === productId)
      return product ? { product, quantity } : null
    })
    .filter((entry): entry is { product: (typeof menu)[number]; quantity: number } => entry !== null)

  const total = orderTotalFromCart(cart, menu)
  const openOrder = orders.find(isOpenOrder)
  const canSend =
    availability.open &&
    connectionStatus === 'connected' &&
    cartEntries.length > 0 &&
    !sending &&
    !openOrder

  const badgeTone =
    connectionStatus === 'connected'
      ? availability.open
        ? 'online'
        : 'closed'
      : connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
        ? 'connecting'
        : connectionStatus === 'rejected'
          ? 'error'
          : 'offline'

  const badgeLabel =
    connectionStatus === 'connected'
      ? availability.open
        ? 'Conectado'
        : 'Tienda cerrada'
      : connectionStatus === 'connecting'
        ? 'Conectando'
        : connectionStatus === 'reconnecting'
          ? 'Reconectando'
          : connectionStatus === 'rejected'
            ? 'Sesión rechazada'
            : 'Sin conexión'

  const handleSend = async () => {
    if (!canSend) return
    setSending(true)
    setMessage('')
    const order = await sendCart()
    if (order) {
      setMessage('Pedido enviado. Esperando la confirmación de Anto…')
    } else {
      setMessage('No pudimos enviar el pedido. Tu carrito sigue guardado.')
    }
    setSending(false)
  }

  return (
    <div className="min-h-svh pb-6">
      <header className="safe-top sticky top-0 z-20 border-b-4 border-white/80 bg-[#ffd0e5]/90 px-3 py-2 backdrop-blur sm:px-5">
        <div className="mx-auto flex max-w-6xl items-center gap-2 sm:gap-3">
          <BrandMark size="sm" className="hidden sm:grid" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-black leading-tight text-berry sm:text-2xl">
              {storeName}
            </h1>
            <p className="truncate text-xs font-extrabold text-ink-soft">
              Mesa {table} · {customerName}
            </p>
          </div>
          <ConnectionBadge tone={badgeTone} label={badgeLabel} />
          <SoundButton compact />
          <Button
            variant="soft"
            size="sm"
            onClick={manualReconnect}
            aria-label="Reconectar con la tienda"
            title="Reconectar"
          >
            <RefreshCw size={20} />
          </Button>
          <Button
            variant="soft"
            size="sm"
            onClick={() => setProfileOpen(true)}
            aria-label="Mi perfil"
            title="Mi perfil"
          >
            <Settings size={20} />
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 pt-3 sm:px-5">
        <StoreStatusBanner
          availability={availability}
          connectionStatus={connectionStatus}
          onReconnect={manualReconnect}
        />

        {connectionStatus === 'rejected' && (
          <div className="mt-3 rounded-3xl border-2 border-white bg-[#ffe1e1] px-4 py-3 text-center text-sm font-black text-[#8a2f2f]">
            <p>No pudimos reconocer tu sesión en esta tienda.</p>
            <Button
              variant="danger"
              size="sm"
              className="mt-2"
              onClick={switchStore}
              icon={<RefreshCw size={16} />}
            >
              Vincular de nuevo
            </Button>
          </div>
        )}

        {errorMessage && connectionStatus !== 'rejected' && (
          <p className="mt-3 rounded-2xl bg-[#fff7e5] px-3 py-2 text-center text-xs font-black text-[#8a4a1f]" aria-live="polite">
            {errorMessage}
          </p>
        )}

        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(330px,1fr)]">
          <aside className="order-1 space-y-3 lg:order-2">
            <section className="rounded-[2rem] border-2 border-white bg-white/85 p-3 shadow-[0_6px_0_#eed8d0] sm:p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-lg font-black text-berry">
                  <ShoppingCart size={20} /> Mi pedido
                </h2>
                <span className="rounded-full bg-mint px-3 py-1 text-sm font-black text-[#236d48]">
                  {formatMoney(total)}
                </span>
              </div>

              {cartEntries.length === 0 ? (
                <p className="rounded-2xl bg-cream px-3 py-4 text-center text-sm font-bold text-ink-soft">
                  Toca una delicia para agregarla a tu pedido.
                </p>
              ) : (
                <ul className="space-y-1">
                  {cartEntries.map(({ product, quantity }) => (
                    <li
                      key={product.id}
                      className="flex items-center gap-2 border-b-2 border-dashed border-[#f1dce5] py-1.5"
                    >
                      <ProductArt art={product.art} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-ink">
                        {product.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setQuantity(product.id, quantity - 1)}
                          aria-label={`Quitar ${product.name}`}
                          icon={<Minus size={18} strokeWidth={3} />}
                        />
                        <span className="min-w-7 text-center text-lg font-black text-berry">{quantity}</span>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setQuantity(product.id, quantity + 1)}
                          aria-label={`Agregar ${product.name}`}
                          disabled={quantity >= 3}
                          icon={<Plus size={18} strokeWidth={3} />}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-3 grid gap-2">
                <Button
                  variant="green"
                  size="lg"
                  block
                  onClick={() => void handleSend()}
                  disabled={!canSend}
                  icon={<Bell size={20} />}
                >
                  {sending ? 'Enviando…' : 'Enviar mi pedido'}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  block
                  onClick={() => {
                    clearCart()
                    setMessage('Carrito vaciado.')
                  }}
                  disabled={cartEntries.length === 0}
                  icon={<Trash2 size={16} />}
                >
                  Vaciar carrito
                </Button>
              </div>

              {openOrder && (
                <p className="mt-2 rounded-2xl bg-butter/70 px-3 py-2 text-center text-xs font-black text-[#7a5a16]" aria-live="polite">
                  {openOrder.status === 'pending_confirmation'
                    ? 'Tu pedido está esperando confirmación. Podrás pedir otra vez cuando Anto lo reciba.'
                    : `Ya tienes un pedido en curso en la mesa ${openOrder.table ?? table}. Podrás pedir otra vez cuando esté entregado.`}
                </p>
              )}
              {!availability.open && cartEntries.length > 0 && (
                <p className="mt-2 text-center text-xs font-black text-[#8a4a1f]">
                  La tienda está cerrada. Tu carrito se guarda para cuando vuelva.
                </p>
              )}
              {outboxCount > 0 && (
                <p className="mt-2 text-center text-xs font-black text-[#8a4a1f]">
                  {outboxCount} {outboxCount === 1 ? 'pedido esperando' : 'pedidos esperando'} confirmación.
                  Se reenviará automáticamente.
                </p>
              )}
              {message && (
                <p className="mt-2 text-center text-sm font-black text-[#236d48]" aria-live="polite">
                  {message}
                </p>
              )}
            </section>

            <section className="rounded-[2rem] border-2 border-white bg-white/85 p-3 shadow-[0_6px_0_#eed8d0] sm:p-4">
              <h2 className="mb-2 flex items-center gap-1.5 text-lg font-black text-berry">
                <Receipt size={20} aria-hidden="true" /> Mis pedidos
              </h2>
              <CustomerOrders orders={orders} />
            </section>
          </aside>

          <section className="order-2 rounded-[2rem] border-2 border-white bg-white/80 p-3 shadow-[0_6px_0_#eed8d0] sm:p-5 lg:order-1">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-xl font-black text-berry sm:text-2xl">
                <UtensilsCrossed size={22} aria-hidden="true" /> Menú de Anto Market
              </h2>
              <span className="rounded-full bg-lilac px-3 py-1 text-xs font-black text-[#5b3f8a]">
                Mesa {table} · {customerName}
              </span>
            </div>
            {menu.length === 0 ? (
              <p className="rounded-2xl bg-cream px-3 py-6 text-center text-sm font-bold text-ink-soft">
                El menú se está preparando. Si ya jugaste antes, se guardará para usarlo sin internet.
              </p>
            ) : (
              <ProductGrid
                products={menu}
                quantities={cart}
                onAdd={(productId) => {
                  addToCart(productId)
                  if (useAppStore.getState().soundEnabled) playPop()
                }}
                onRemove={(productId) => {
                  addToCart(productId, -1)
                  if (useAppStore.getState().soundEnabled) playPop()
                }}
              />
            )}
            <p className="mt-3 text-center text-xs font-bold text-ink-soft">
              Máximo 3 de cada delicia. Puedes seguir mirando el menú aunque la tienda esté cerrada.
            </p>
          </section>
        </div>
      </main>

      <CustomerProfile open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  )
}
