import { Heart } from 'lucide-react'
import { cn } from '../utils/cn'

/** The app name, kept the same in the footer of every screen. */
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
        'flex w-full items-center gap-1 text-center text-[0.7rem] font-black text-berry sm:text-xs',
        align === 'start' && 'justify-start',
        align === 'center' && 'justify-center',
        align === 'end' && 'justify-end',
        className,
      )}
    >
      Anto Market
      <Heart size={12} className="shrink-0 text-rose" aria-hidden="true" />
    </p>
  )
}
