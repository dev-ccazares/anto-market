import { ShoppingCart, UtensilsCrossed } from 'lucide-react'
import { formatMoney } from '../utils/format'

/** Shortcuts for the single-column layout; both panels are already visible on desktop. */
export function MobileOrderNav({ total, label }: { total: number; label: string }) {
  return (
    <nav aria-label="Accesos al menú y al pedido" className="mobile-order-nav">
      <a href="#menu" className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-cream px-3 text-sm font-black text-ink">
        <UtensilsCrossed size={18} aria-hidden="true" /> Menú
      </a>
      <a href="#pedido" className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-mint px-3 text-sm font-black text-[#236d48]">
        <ShoppingCart size={18} aria-hidden="true" /> {label} · {formatMoney(total)}
      </a>
    </nav>
  )
}
