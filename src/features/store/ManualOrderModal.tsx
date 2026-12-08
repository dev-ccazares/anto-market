import { useEffect, useState } from 'react'
import { Check, ChefHat, Minus, Plus, Undo2 } from 'lucide-react'
import type { OrderLine, Product } from '../../types/catalog'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'
import { ProductArt } from '../../components/ProductArt'
import { formatMoney } from '../../utils/format'

interface ManualOrderModalProps {
  open: boolean
  products: Product[]
  onClose: () => void
  onSend: (items: OrderLine[]) => void
}

export function ManualOrderModal({ open, products, onClose, onSend }: ManualOrderModalProps) {
  const [draft, setDraft] = useState<Record<string, number>>({})

  useEffect(() => {
    // Resetting a draft when the modal opens is intentional UI state.
    // oxlint-disable-next-line react/set-state-in-effect
    if (open) setDraft({})
  }, [open])

  const change = (productId: string, delta: number) => {
    setDraft((current) => {
      const next = Math.max(0, Math.min(3, (current[productId] ?? 0) + delta))
      const copy = { ...current }
      if (next === 0) delete copy[productId]
      else copy[productId] = next
      return copy
    })
  }

  const items: OrderLine[] = Object.entries(draft).map(([productId, quantity]) => ({
    productId,
    quantity,
  }))

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="inline-flex items-center gap-2">
          <ChefHat size={28} className="shrink-0 text-berry" aria-hidden="true" />
          ¿Qué delicia te apetece?
        </span>
      }
      size="xl"
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
        {products.map((product) => (
          <div
            key={product.id}
            className="flex flex-col items-center gap-1 rounded-3xl border-2 border-white bg-[#fff0f6] p-3 text-center"
          >
            <ProductArt art={product.art} size="md" />
            <p className="line-clamp-2 text-xs font-extrabold leading-tight text-ink">
              {product.name}
            </p>
            <p className="rounded-full bg-white px-2 py-0.5 text-xs font-black text-berry">
              {formatMoney(product.price)}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <Button
                variant="danger"
                size="sm"
                onClick={() => change(product.id, -1)}
                aria-label={`Quitar ${product.name}`}
                disabled={!draft[product.id]}
                icon={<Minus size={18} strokeWidth={3} />}
              />
              <span className="min-w-6 text-center text-2xl font-black text-berry">
                {draft[product.id] ?? 0}
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => change(product.id, 1)}
                aria-label={`Agregar ${product.name}`}
                disabled={(draft[product.id] ?? 0) >= 3}
                icon={<Plus size={18} strokeWidth={3} />}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        <Button
          variant="green"
          size="lg"
          block
          onClick={() => {
            if (items.length) onSend(items)
          }}
          disabled={items.length === 0}
          icon={<Check size={20} strokeWidth={3} />}
        >
          Enviar pedido a Anto
        </Button>
        <Button variant="ghost" block onClick={onClose} icon={<Undo2 size={20} />}>
          Volver
        </Button>
      </div>
    </Modal>
  )
}
