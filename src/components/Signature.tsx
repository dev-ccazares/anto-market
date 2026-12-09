import { Heart } from 'lucide-react'
import { cn } from '../utils/cn'

/** The author's signature, kept the same for every screen. */
export function Signature({
  className,
  align = 'center',
}: {
  className?: string
  align?: 'start' | 'center' | 'end'
}) {
  return (
    <p
      className={cn(
        'flex w-full items-center gap-1 text-center text-[0.7rem] font-bold text-ink-soft sm:text-xs',
        align === 'start' && 'justify-start',
        align === 'center' && 'justify-center',
        align === 'end' && 'justify-end',
        className,
      )}
    >
      Hecho con amor para Anto
      <Heart size={14} className="shrink-0 text-rose" aria-hidden="true" />
    </p>
  )
}
