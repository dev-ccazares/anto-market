import { cn } from '../utils/cn'

export type ConnectionTone = 'online' | 'offline' | 'connecting' | 'closed' | 'error'

const toneClasses: Record<ConnectionTone, string> = {
  online: 'bg-mint text-[#236d48]',
  offline: 'bg-[#ffe1e1] text-[#8a2f2f]',
  connecting: 'bg-butter text-[#7a5a16]',
  closed: 'bg-lilac text-[#5b3f8a]',
  error: 'bg-[#ffd7d7] text-[#8a2f2f]',
}

const dotClasses: Record<ConnectionTone, string> = {
  online: 'bg-[#2e9d62]',
  offline: 'bg-[#c94b4b]',
  connecting: 'bg-[#d9a520] animate-pulse',
  closed: 'bg-[#8c6ac7]',
  error: 'bg-[#c94b4b]',
}

interface ConnectionBadgeProps {
  tone: ConnectionTone
  label: string
  className?: string
}

export function ConnectionBadge({ tone, label, className }: ConnectionBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-extrabold sm:text-sm',
        toneClasses[tone],
        className,
      )}
    >
      <span className={cn('size-2.5 rounded-full', dotClasses[tone])} />
      {label}
    </span>
  )
}
