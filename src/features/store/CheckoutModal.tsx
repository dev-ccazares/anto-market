import { useEffect, useState } from 'react'
import { Banknote, CheckCircle2, Coins, Undo2 } from 'lucide-react'
import type { Order } from '../../types/orders'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { formatMoney } from '../../utils/format'

interface CheckoutModalProps {
  open: boolean
  order: Order | null
  onClose: () => void
  onFinish: () => void
}

const moneyOptions = [
  { value: 1, label: '$1' },
  { value: 2, label: '$2' },
  { value: 5, label: '$5' },
  { value: 10, label: '$10' },
]

export function CheckoutModal({ open, order, onClose, onFinish }: CheckoutModalProps) {
  const [received, setReceived] = useState(0)

  useEffect(() => {
    // Each opened order starts with no cash received.
    // oxlint-disable-next-line react/set-state-in-effect
    if (open) setReceived(0)
  }, [open, order?.id])

  if (!order) return null
  const due = order.total
  const change = received - due
  const canFinish = received >= due && due > 0

  return (
    <Modal open={open} onClose={onClose} title="¡A la cajita registradora!" size="md">
      <div className="text-center">
        <div className="flex justify-center text-berry" aria-hidden="true">
          <Banknote size={64} strokeWidth={1.8} />
        </div>
        <div className="mt-3 rounded-2xl bg-butter px-4 py-3">
          <p className="text-sm font-black text-[#7a5a16]">Total a pagar</p>
          <p className="text-5xl font-black text-berry">{formatMoney(due)}</p>
        </div>

        <div className="mt-4 rounded-2xl bg-cream px-4 py-3">
          <p className="text-sm font-black text-ink-soft">Dinero recibido</p>
          <p className="text-3xl font-black text-ink">{formatMoney(received)}</p>
        </div>

        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {moneyOptions.map((option) => (
            <Button
              key={option.value}
              variant="green"
              size="lg"
              onClick={() => setReceived((value) => value + option.value)}
              icon={option.value <= 2 ? <Coins size={22} /> : <Banknote size={22} />}
            >
              {option.label}
            </Button>
          ))}
        </div>

        <p
          className={`mt-4 flex min-h-12 items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-xl font-black ${
            canFinish ? 'bg-mint text-[#236d48]' : 'bg-[#ffe1e1] text-[#8a2f2f]'
          }`}
          aria-live="polite"
        >
          {canFinish ? (
            <>
              <CheckCircle2 size={22} aria-hidden="true" /> Cambio: {formatMoney(change)}
            </>
          ) : (
            `Faltan ${formatMoney(Math.max(0, due - received))}`
          )}
        </p>

        <div className="mt-4 space-y-2">
          <Button
            variant="green"
            size="lg"
            block
            onClick={onFinish}
            disabled={!canFinish}
            icon={<CheckCircle2 size={24} />}
          >
            ¡Pedido listo!
          </Button>
          <Button
            variant="soft"
            block
            onClick={() => setReceived(due)}
            icon={<Banknote size={20} />}
          >
            Pago exacto
          </Button>
          <Button variant="ghost" block onClick={onClose} icon={<Undo2 size={20} />}>
            Volver
          </Button>
        </div>
      </div>
    </Modal>
  )
}
