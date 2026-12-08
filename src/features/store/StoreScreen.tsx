import { useEffect, useRef, useState } from 'react'
import { Bell, Ear, Sparkles, Trash2, Users } from 'lucide-react'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { ProductArt } from '../../components/ProductArt'
import { ProductGrid } from '../catalog/ProductGrid'
import { OrderStatusBadge } from '../orders/OrderStatusBadge'
import { OrderTiles } from '../orders/OrderTiles'
import { CheckoutModal } from './CheckoutModal'
import { ManualOrderModal } from './ManualOrderModal'
import { RemoteBar } from './RemoteBar'
import { StoreHeader } from './StoreHeader'
import { StoreProfile } from '../profile/StoreProfile'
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

const animals = ['🐻', '🐰', '🐱', '🐶', '🦊', '🐼']

function faceFor(order: Order): string {
  if (order.source === 'remote') return '🧑‍🍳'
  if (order.source === 'manual') return '👩‍👧'
  const index = order.id.charCodeAt(0) % animals.length
  return animals[index] ?? '🐻'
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
  const phrase = order.table
    ? `${label} quiere ${parts.join(' y ')}, por favor.`
    : `Hola Anto, quisiera ${parts.join(' y ')}, por favor.`
  speechService.speak(phrase, { interrupt: true })
}

export function StoreScreen() {
  const storeOpen = useStoreStore((state) => state.open)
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
  const [mode, setMode] = useState<'surprise' | 'manual'>('surprise')
  const [profileOpen, setProfileOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [celebrating, setCelebrating] = useState(false)

  const initialCreated = useRef(false)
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
      speechService.speak('¡Bienvenida, chef Anto!', { interrupt: true })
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
    if (initialCreated.current || ordersLoading || products.length === 0) return
    if (currentOrder || queue.length > 0) {
      initialCreated.current = true
      return
    }
    initialCreated.current = true
    void createSurprise()
    // createSurprise is stable enough for this one-shot bootstrap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ordersLoading, products.length, currentOrder, queue.length])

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
        setMode('surprise')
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
      setMode('manual')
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

  function handleCheckout() {
    if (!currentOrder) {
      setMessage('Primero elige un cliente.')
      return
    }
    if (Object.keys(cart).length === 0) {
      setMessage('👆 Agrega un producto primero.')
      return
    }
    if (!orderMatchesItems(currentOrder, cart)) {
      setMessage('💡 Falta algo del pedido. Escucha al cliente.')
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
    <div className="min-h-svh pb-6">
      <StoreHeader onOpenProfile={() => setProfileOpen(true)} />

      <main className="mx-auto max-w-7xl px-3 pt-3 sm:px-5">
        <RemoteBar
          queueCount={queue.length}
          salesCount={summary.count}
          earned={summary.total}
          onNext={() => {
            if (currentOrder) {
              setMessage('Primero termina el pedido actual.')
              return
            }
            void nextRemote()
          }}
          onOpenProfile={() => setProfileOpen(true)}
          nextDisabled={Boolean(currentOrder)}
        />

        {!storeOpen && (
          <div className="mt-3 rounded-3xl border-2 border-white bg-lilac px-4 py-3 text-center text-sm font-black text-[#5b3f8a]">
            La tienda está cerrada para clientes. Puedes seguir jugando aquí.
          </div>
        )}

        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(330px,1fr)]">
          <aside className="order-1 space-y-3 lg:order-2">
            <section className="rounded-[2rem] border-2 border-white bg-white/85 p-3 shadow-[0_6px_0_#eed8d0] sm:p-4">
              {currentOrder ? (
                <>
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-5xl" aria-hidden="true">
                      {faceFor(currentOrder)}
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
                  <OrderTiles order={currentOrder} />
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <Button variant="soft" size="md" onClick={() => speakOrder(currentOrder)} icon={<Ear size={20} />}>
                      Escuchar
                    </Button>
                    <Button
                      variant="yellow"
                      size="md"
                      onClick={() => setMessage('Termina el pedido y cobra para recibir al siguiente.')}
                      icon={<Bell size={20} />}
                    >
                      Siguiente
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    block
                    className="mt-2"
                    onClick={() => setCancelOpen(true)}
                  >
                    Cancelar pedido
                  </Button>
                </>
              ) : (
                <div className="py-2 text-center">
                  <div className="text-6xl" aria-hidden="true">
                    🐻
                  </div>
                  <h2 className="mt-1 text-xl font-black text-berry">¿Quién viene a comer?</h2>
                  <p className="mt-1 text-sm font-bold text-ink-soft">
                    Elige un cliente sorpresa o crea el pedido tú.
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <Button variant="primary" size="lg" onClick={() => void createSurprise()} icon={<Sparkles size={22} />}>
                      Cliente sorpresa
                    </Button>
                    <Button
                      variant="lilac"
                      size="lg"
                      onClick={() => {
                        setMode('manual')
                        setManualOpen(true)
                      }}
                    >
                      👩‍🍳 Yo elijo
                    </Button>
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-[2rem] border-2 border-white bg-white/85 p-3 shadow-[0_6px_0_#eed8d0] sm:p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-lg font-black text-berry">🛒 Preparando con amor</h2>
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
                    <li
                      key={product.id}
                      className="flex items-center gap-2 border-b-2 border-dashed border-[#f1dce5] py-1.5"
                    >
                      <ProductArt art={product.art} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-ink">
                        {product.name}
                      </span>
                      <span className="text-lg font-black text-berry">×{quantity}</span>
                      <Button
                        variant="soft"
                        size="sm"
                        onClick={() => handleRemove(product.id)}
                        aria-label={`Quitar ${product.name}`}
                      >
                        −
                      </Button>
                    </li>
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
                >
                  💵 Cobrar
                </Button>
                <Button variant="ghost" size="sm" block onClick={() => setCart({})} icon={<Trash2 size={18} />}>
                  Vaciar pedido
                </Button>
              </div>
              <p className="mt-2 min-h-6 text-center text-sm font-black text-[#236d48]" aria-live="polite">
                {message}
              </p>
              {currentOrder && !orderReadyToPay && cartEntries.length > 0 && (
                <p className="text-center text-xs font-bold text-[#8a4a1f]">
                  Revisa las cantidades del pedido antes de cobrar.
                </p>
              )}
            </section>
          </aside>

          <section className="order-2 rounded-[2rem] border-2 border-white bg-white/80 p-3 shadow-[0_6px_0_#eed8d0] sm:p-5 lg:order-1">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black text-berry sm:text-2xl">🍽️ Delicias de Anto</h2>
              <div className="flex gap-1 rounded-2xl bg-cream p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('surprise')
                    if (!currentOrder) void createSurprise()
                  }}
                  className={`min-h-10 rounded-xl px-2.5 py-1.5 text-xs font-black transition sm:text-sm ${
                    mode === 'surprise' ? 'bg-mint text-[#236d48] shadow-[0_3px_0_#9bd8ae]' : 'text-ink-soft'
                  }`}
                >
                  🐻 Sorpresa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (currentOrder) {
                      setMessage('Termina el pedido actual para cambiar de modo.')
                      return
                    }
                    setMode('manual')
                    setManualOpen(true)
                  }}
                  className={`min-h-10 rounded-xl px-2.5 py-1.5 text-xs font-black transition sm:text-sm ${
                    mode === 'manual' ? 'bg-lilac text-[#5b3f8a] shadow-[0_3px_0_#cbbcf0]' : 'text-ink-soft'
                  }`}
                >
                  💗 Yo soy el cliente
                </button>
              </div>
            </div>
            {!currentOrder && (
              <p className="mb-2 rounded-2xl bg-butter/70 px-3 py-2 text-center text-sm font-black text-[#7a5a16]">
                Primero elige un cliente para empezar a cocinar.
              </p>
            )}
            <ProductGrid
              products={products}
              quantities={cart}
              onAdd={handleAdd}
              disabled={!currentOrder}
            />
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs font-bold text-ink-soft">
              <Users size={14} /> Los pedidos de clientes conectados aparecen automáticamente.
            </p>
          </section>
        </div>
      </main>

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
          <Button variant="danger" size="lg" block onClick={() => void handleCancel()}>
            Sí, cancelar pedido
          </Button>
          <Button variant="soft" block onClick={() => setCancelOpen(false)}>
            No, seguir cocinando
          </Button>
        </div>
      </Modal>
      <StoreProfile open={profileOpen} onClose={() => setProfileOpen(false)} />

      {celebrating && (
        <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center bg-[#56364e]/35 p-4">
          <div className="animate-pop rounded-[2.5rem] border-4 border-white bg-white px-8 py-7 text-center shadow-2xl">
            <div className="text-7xl" aria-hidden="true">
              🎉
            </div>
            <p className="mt-2 text-3xl font-black text-berry">¡Venta realizada!</p>
            <p className="text-lg font-extrabold text-ink-soft">⭐ ¡Excelente trabajo, Anto! ⭐</p>
          </div>
        </div>
      )}
    </div>
  )
}
