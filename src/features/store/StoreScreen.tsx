import { useEffect, useRef, useState } from 'react'
import {
  Banknote,
  Bird,
  Cat,
  ChefHat,
  Dog,
  Ear,
  Heart,
  HeartHandshake,
  Panda,
  PartyPopper,
  QrCode,
  Rabbit,
  ShoppingCart,
  Squirrel,
  Star,
  Trash2,
  Undo2,
  Users,
  UtensilsCrossed,
} from 'lucide-react'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { AppFooter } from '../../components/AppFooter'
import { CartItemRow } from '../../components/CartItemRow'
import { MobileOrderNav } from '../../components/MobileOrderNav'
import { ProductGrid } from '../catalog/ProductGrid'
import { OrderStatusBadge } from '../orders/OrderStatusBadge'
import { OrderTiles } from '../orders/OrderTiles'
import { CheckoutModal } from './CheckoutModal'
import { ManualOrderModal } from './ManualOrderModal'
import { RemoteBar } from './RemoteBar'
import { StoreHeader } from './StoreHeader'
import { StoreProfile, type ProfileTab } from '../profile/StoreProfile'
import { useHostConnection } from '../../hooks/useHostConnection'
import { useWakeLock } from '../../hooks/useWakeLock'
import { useCatalogStore } from '../../stores/catalogStore'
import { useOrdersStore } from '../../stores/ordersStore'
import { useStoreStore } from '../../stores/storeStore'
import { useAppStore } from '../../stores/appStore'
import { speechService } from '../../services/audio/speech'
import { playPop, playSuccess } from '../../services/audio/sounds'
import { orderMatchesItems, orderTotalFromCart } from '../../services/orders/orderLogic'
import type { Order } from '../../types/orders'
import type { OrderLine } from '../../types/catalog'
import { formatMoney } from '../../utils/format'
import { customerLabel } from '../../utils/labels'
import { genderCopy } from '../../utils/gender'

function OrderFace({ order }: { order: Order }) {
  if (order.source === 'remote') return <ChefHat size={44} strokeWidth={2.2} aria-hidden="true" />
  if (order.source === 'manual')
    return <HeartHandshake size={44} strokeWidth={2.2} aria-hidden="true" />

  const index = order.id.charCodeAt(0) % 6
  if (index === 1) return <Cat size={44} strokeWidth={2.2} aria-hidden="true" />
  if (index === 2) return <Dog size={44} strokeWidth={2.2} aria-hidden="true" />
  if (index === 3) return <Squirrel size={44} strokeWidth={2.2} aria-hidden="true" />
  if (index === 4) return <Panda size={44} strokeWidth={2.2} aria-hidden="true" />
  if (index === 5) return <Bird size={44} strokeWidth={2.2} aria-hidden="true" />
  return <Rabbit size={44} strokeWidth={2.2} aria-hidden="true" />
}

/**
 * Reads the order out loud by itself. Remote orders are introduced with the
 * table and the customer name ("Mesa 2 Papi quiere…"); local orders keep the
 * original playful phrasing.
 */
function speakOrder(order: Order): void {
  if (!useAppStore.getState().soundEnabled) return
  const parts = order.pricedItems.map((item) => {
    const name = item.quantity === 1 ? item.name : item.plural
    return `${item.quantity} ${name}`
  })
  const label = customerLabel(order)
  const chefName = useStoreStore.getState().identity.chefName
  const phrase = order.table
    ? `${label} quiere ${parts.join(' y ')}, por favor.`
    : `Hola ${chefName}, quisiera ${parts.join(' y ')}, por favor.`
  speechService.speak(phrase, { interrupt: true })
}

export function StoreScreen() {
  const storeOpen = useStoreStore((state) => state.open)
  const chefName = useStoreStore((state) => state.identity.chefName)
  const products = useCatalogStore((state) => state.products)
  const currentOrder = useOrdersStore((state) => state.currentOrder)
  const queue = useOrdersStore((state) => state.queue)
  const ordersLoading = useOrdersStore((state) => state.loading)
  const summary = useOrdersStore((state) => state.summary)
  const createLocalOrder = useOrdersStore((state) => state.createLocalOrder)
  const nextRemote = useOrdersStore((state) => state.nextRemote)
  const completeCurrent = useOrdersStore((state) => state.completeCurrent)
  const cancelCurrent = useOrdersStore((state) => state.cancelCurrent)

  const [cart, setCart] = useState<Record<string, number>>({})
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileTab, setProfileTab] = useState<ProfileTab | undefined>(undefined)
  const [manualOpen, setManualOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [celebrating, setCelebrating] = useState(false)

  const creating = useRef(false)
  const autoNextBusy = useRef(false)
  const welcomed = useRef(false)
  const lastSpokenOrder = useRef<string | null>(null)
  const celebrationTimer = useRef<number | null>(null)

  useHostConnection(true)
  useWakeLock(storeOpen)

  useEffect(() => {
    if (welcomed.current) return
    welcomed.current = true
    if (useAppStore.getState().soundEnabled) {
      speechService.speak(
        `¡${genderCopy(useAppStore.getState().theme).welcome}, chef ${useStoreStore.getState().identity.chefName}!`,
        { interrupt: true },
      )
    }
  }, [])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setCart({})
    setMessage('')
    setCheckoutOpen(false)
  }, [currentOrder?.id])

  useEffect(() => {
    // As soon as an order becomes the one being prepared, read it out loud.
    // This covers surprise, manual and remote orders without pressing
    // "Escuchar"; the button remains as a manual replay.
    if (!currentOrder) {
      lastSpokenOrder.current = null
      return
    }
    if (lastSpokenOrder.current === currentOrder.id) return
    lastSpokenOrder.current = currentOrder.id
    speakOrder(currentOrder)
  }, [currentOrder])

  useEffect(() => {
    return () => {
      if (celebrationTimer.current) window.clearTimeout(celebrationTimer.current)
    }
  }, [])

  useEffect(() => {
    if (ordersLoading || currentOrder || queue.length === 0 || celebrating) return
    if (autoNextBusy.current) return
    autoNextBusy.current = true
    void nextRemote().finally(() => {
      autoNextBusy.current = false
    })
  }, [ordersLoading, currentOrder, queue.length, celebrating, nextRemote])

  async function createSurprise() {
    if (creating.current) return
    if (useOrdersStore.getState().currentOrder) return
    const available = products.filter((product) => product.available)
    if (available.length === 0) {
      setMessage('No hay productos disponibles.')
      return
    }
    creating.current = true
    try {
      const first = available[Math.floor(Math.random() * available.length)]
      const secondPool = available.filter((product) => product.id !== first?.id)
      const second =
        secondPool.length > 0
          ? secondPool[Math.floor(Math.random() * secondPool.length)]
          : undefined
      const items: OrderLine[] = []
      if (first) {
        items.push({ productId: first.id, quantity: 1 + Math.floor(Math.random() * 3) })
      }
      if (second) {
        items.push({ productId: second.id, quantity: 1 + Math.floor(Math.random() * 2) })
      }
      const order = await createLocalOrder(items, 'surprise')
      if (order) {
        setMessage('¡Llegó un cliente sorpresa!')
      }
    } finally {
      creating.current = false
    }
  }

  async function handleManualSend(items: OrderLine[]) {
    if (useOrdersStore.getState().currentOrder) {
      setManualOpen(false)
      setMessage('Primero termina el pedido actual.')
      return
    }
    const order = await createLocalOrder(items, 'manual')
    if (order) {
      setManualOpen(false)
      setMessage('Pedido elegido. ¡A cocinar!')
    } else {
      setMessage('No pudimos crear el pedido.')
    }
  }

  function handleAdd(productId: string) {
    if (!currentOrder) {
      setMessage('Primero elige un cliente.')
      return
    }
    const product = products.find((item) => item.id === productId)
    if (!product?.available) return
    const quantity = cart[productId] ?? 0
    if (quantity >= 3) return
    setCart((current) => ({ ...current, [productId]: quantity + 1 }))
    setMessage(`✓ ${product.name} agregado`)
    playPop()
  }

  function handleRemove(productId: string) {
    setCart((current) => {
      const quantity = (current[productId] ?? 0) - 1
      const next = { ...current }
      if (quantity <= 0) delete next[productId]
      else next[productId] = quantity
      return next
    })
  }

  function openProfile(tab?: ProfileTab) {
    setProfileTab(tab)
    setProfileOpen(true)
  }

  function handleCheckout() {
    if (!currentOrder) {
      setMessage('Primero elige un cliente.')
      return
    }
    if (Object.keys(cart).length === 0) {
      setMessage('Agrega un producto primero.')
      return
    }
    if (!orderMatchesItems(currentOrder, cart)) {
      setMessage('Falta algo del pedido. Escucha al cliente.')
      if (useAppStore.getState().soundEnabled) {
        speechService.speak('Falta algo del pedido. Escucha al cliente.', { interrupt: true })
      }
      return
    }
    setCheckoutOpen(true)
    if (useAppStore.getState().soundEnabled) {
      speechService.speak(`Son ${currentOrder.total} dólares.`, { interrupt: true })
    }
  }

  async function handleFinish() {
    const order = await completeCurrent()
    if (!order) return
    setCheckoutOpen(false)
    setCart({})
    setCelebrating(true)
    playSuccess()
    if (useAppStore.getState().soundEnabled) {
      speechService.speak('¡Muchas gracias, Anto! ¡Excelente venta!', { interrupt: true })
    }
    if (celebrationTimer.current) window.clearTimeout(celebrationTimer.current)
    celebrationTimer.current = window.setTimeout(() => setCelebrating(false), 2200)
  }

  async function handleCancel() {
    setCancelOpen(false)
    setCheckoutOpen(false)
    setCart({})
    await cancelCurrent()
    setMessage('Pedido cancelado. Puedes recibir al siguiente cliente.')
    if (useAppStore.getState().soundEnabled) {
      speechService.speak('Pedido cancelado.', { interrupt: true })
    }
  }

  const cartEntries = Object.entries(cart)
    .map(([productId, quantity]) => {
      const product = products.find((item) => item.id === productId)
      return product ? { product, quantity } : null
    })
    .filter((entry): entry is { product: (typeof products)[number]; quantity: number } => entry !== null)

  const cartTotal = orderTotalFromCart(cart, products)
  const orderReadyToPay = currentOrder ? orderMatchesItems(currentOrder, cart) : false

  return (
    <div className={currentOrder ? 'app-screen order-screen min-h-svh pb-6' : 'app-screen min-h-svh pb-6'}>
      <StoreHeader onOpenProfile={() => openProfile('shop')} />

      <main className="mx-auto max-w-7xl px-3 pt-3 sm:px-5">
        <RemoteBar
          queueCount={queue.length}
          salesCount={summary.count}
          earned={summary.total}
          onOpenProfile={() => openProfile('share')}
        />

        {!storeOpen && (
          <div className="mt-3 rounded-3xl border-2 border-white bg-lilac px-4 py-3 text-center text-sm font-black text-[#5b3f8a]">
            La tienda está cerrada para clientes. Puedes seguir jugando aquí.
          </div>
        )}

        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(330px,1fr)]">
          <aside className="contents lg:order-2 lg:block lg:space-y-3">
            <section className="order-1 rounded-[2rem] border-2 border-white bg-white/85 p-3 shadow-[0_6px_0_var(--color-shade)] sm:p-4">
              {currentOrder ? (
                <>
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-berry">
                      <OrderFace order={currentOrder} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-xl font-black text-berry">
                        {currentOrder.table ? `Mesa ${currentOrder.table}` : currentOrder.customerName}
                      </h2>
                      <OrderStatusBadge status={currentOrder.status} />
                    </div>
                    <span className="rounded-full bg-butter px-3 py-1 text-lg font-black text-[#7a5a16]">
                      {formatMoney(currentOrder.total)}
                    </span>
                  </div>
                  <OrderTiles order={currentOrder} expandable={false} />
                  <Button
                    variant="soft"
                    size="md"
                    block
                    className="mt-3"
                    onClick={() => speakOrder(currentOrder)}
                    icon={<Ear size={20} />}
                  >
                    Escuchar de nuevo
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    block
                    className="mt-2"
                    onClick={() => setCancelOpen(true)}
                    icon={<Trash2 size={18} />}
                  >
                    Cancelar pedido
                  </Button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2 text-center">
                  <Button
                    variant="soft"
                    size="lg"
                    className="col-span-2"
                    onClick={() => openProfile('share')}
                    icon={<QrCode size={22} aria-hidden="true" />}
                  >
                    Invita a un cliente
                  </Button>
                  <Button
                    variant="green"
                    onClick={() => void createSurprise()}
                    icon={<Panda size={20} aria-hidden="true" />}
                  >
                    Cliente sorpresa
                  </Button>
                  <Button
                    variant="lilac"
                    onClick={() => setManualOpen(true)}
                    icon={<Heart size={20} aria-hidden="true" />}
                  >
                    Yo soy el cliente
                  </Button>
                </div>
              )}
            </section>

            <section id="pedido" tabIndex={-1} className="order-section order-3 rounded-[2rem] border-2 border-white bg-white/85 p-3 shadow-[0_6px_0_var(--color-shade)] sm:p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-lg font-black text-berry">
                  <ShoppingCart size={20} aria-hidden="true" /> Preparando con amor
                </h2>
                <span className="rounded-full bg-mint px-3 py-1 text-sm font-black text-[#236d48]">
                  {cartEntries.length} {cartEntries.length === 1 ? 'delicia' : 'delicias'}
                </span>
              </div>
              {cartEntries.length === 0 ? (
                <p className="rounded-2xl bg-cream px-3 py-4 text-center text-sm font-bold text-ink-soft">
                  Toca una delicia del menú para agregarla.
                </p>
              ) : (
                <ul className="space-y-1">
                  {cartEntries.map(({ product, quantity }) => (
                    <CartItemRow
                      key={product.id}
                      product={product}
                      quantity={quantity}
                      onRemove={() => handleRemove(product.id)}
                      onAdd={() => handleAdd(product.id)}
                    />
                  ))}
                </ul>
              )}
              <div className="mt-3 rounded-2xl bg-butter px-3 py-2 text-center">
                <span className="text-sm font-black text-[#7a5a16]">Total: </span>
                <span className="text-3xl font-black text-berry">{formatMoney(cartTotal)}</span>
              </div>
              <div className="mt-2 grid gap-2">
                <Button
                  variant="green"
                  size="lg"
                  block
                  onClick={handleCheckout}
                  disabled={!currentOrder || cartEntries.length === 0}
                  icon={<Banknote size={22} />}
                >
                  Cobrar
                </Button>
                <Button variant="danger" size="sm" block onClick={() => setCart({})} icon={<Trash2 size={18} />}>
                  Vaciar pedido
                </Button>
              </div>
              <p className="text-center text-sm font-black text-[#236d48] not-empty:mt-2" aria-live="polite">
                {message}
              </p>
              {currentOrder && !orderReadyToPay && cartEntries.length > 0 && (
                <p className="text-center text-xs font-bold text-[#8a4a1f]">
                  Revisa las cantidades del pedido antes de cobrar.
                </p>
              )}
            </section>
          </aside>

          <section id="menu" tabIndex={-1} className="order-section order-2 min-w-0 rounded-[2rem] border-2 border-white bg-white/80 p-2.5 shadow-[0_6px_0_var(--color-shade)] sm:p-5 lg:order-1">
            <h2 className="mb-3 flex items-center gap-1.5 text-xl font-black text-berry sm:text-2xl">
              <UtensilsCrossed size={22} aria-hidden="true" /> Delicias de {chefName}
            </h2>
            {!currentOrder && (
              <p className="mb-2 rounded-2xl bg-butter/70 px-3 py-2 text-center text-sm font-black text-[#7a5a16]">
                Primero elige un cliente para empezar a cocinar.
              </p>
            )}
            <ProductGrid
              products={products}
              quantities={cart}
              onAdd={handleAdd}
              onRemove={handleRemove}
              disabled={!currentOrder}
            />
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs font-bold text-ink-soft">
              <Users size={14} /> Los pedidos de clientes conectados aparecen automáticamente.
            </p>
          </section>
        </div>

        <AppFooter className="mt-4" />
      </main>

      {currentOrder && <MobileOrderNav label="Preparación" total={cartTotal} />}
      <CheckoutModal
        open={checkoutOpen}
        order={currentOrder}
        onClose={() => setCheckoutOpen(false)}
        onFinish={() => void handleFinish()}
      />
      <ManualOrderModal
        open={manualOpen}
        products={products.filter((product) => product.available)}
        onClose={() => setManualOpen(false)}
        onSend={(items) => void handleManualSend(items)}
      />
      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="¿Cancelar este pedido?" size="sm">
        <p className="text-center font-bold text-ink-soft">
          El cliente tendrá que pedir de nuevo. Esta acción no se puede deshacer.
        </p>
        <div className="mt-4 grid gap-2">
          <Button
            variant="danger"
            size="lg"
            block
            onClick={() => void handleCancel()}
            icon={<Trash2 size={22} />}
          >
            Sí, cancelar pedido
          </Button>
          <Button variant="soft" block onClick={() => setCancelOpen(false)} icon={<Undo2 size={20} />}>
            No, seguir cocinando
          </Button>
        </div>
      </Modal>
      <StoreProfile
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        initialTab={profileTab}
      />

      {celebrating && (
        <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-ink/35 p-4">
          <div className="animate-pop rounded-[2.5rem] border-4 border-white bg-white px-8 py-7 text-center shadow-2xl">
            <div className="flex justify-center text-berry" aria-hidden="true">
              <PartyPopper size={68} strokeWidth={1.8} />
            </div>
            <p className="mt-2 text-3xl font-black text-berry">¡Venta realizada!</p>
            <p className="flex items-center justify-center gap-1.5 text-lg font-extrabold text-ink-soft">
              <Star size={20} className="text-[#e7b53b]" aria-hidden="true" />
              ¡Excelente trabajo, Anto!
              <Star size={20} className="text-[#e7b53b]" aria-hidden="true" />
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
