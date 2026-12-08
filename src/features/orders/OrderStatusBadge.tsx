import { Ban, Bell, Check, ChefHat, Clock, PackageCheck, XCircle } from 'lucide-react'
import type { OrderStatus } from '../../types/orders'
import { ORDER_STATUS_LABEL } from '../../types/orders'
import { cn } from '../../utils/cn'

const styles: Record<OrderStatus, { className: string; icon: typeof Clock }> = {
  pending_confirmation: { className: 'bg-butter text-[#7a5a16]', icon: Clock },
  received: { className: 'bg-lilac text-[#5b3f8a]', icon: Bell },
  preparing: { className: 'bg-[#ffe2cc] text-[#8a4a1f]', icon: ChefHat },
  ready: { className: 'bg-mint text-[#236d48]', icon: PackageCheck },
  delivered: { className: 'bg-[#e3f6e9] text-[#236d48]', icon: Check },
  cancelled: { className: 'bg-[#ffe1e1] text-[#8a2f2f]', icon: XCircle },
  rejected: { className: 'bg-[#fff0d6] text-[#8a4a1f]', icon: Ban },
}

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  const style = styles[status]
  const Icon = style.icon
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black sm:text-sm',
        style.className,
        className,
      )}
    >
      <Icon size={16} strokeWidth={3} />
      {ORDER_STATUS_LABEL[status]}
    </span>
  )
}
