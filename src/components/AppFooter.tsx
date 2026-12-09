import { Heart } from 'lucide-react'
import { ProductArt } from './ProductArt'
import { cn } from '../utils/cn'

/** Closing line of every screen: app name on the left, dedication on the right. */
export function AppFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        'app-footer flex w-full shrink-0 items-center justify-between gap-2 text-[0.7rem] sm:text-xs',
        className,
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5 font-black text-berry">
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/80 shadow-[0_2px_0_var(--color-shade)]">
          <ProductArt art={{ kind: 'icon', name: 'cupcake', color: '#f48eaa' }} size="xs" />
        </span>
        Anto Market
      </span>
      <span className="flex min-w-0 items-center gap-1 text-right font-bold text-ink-soft">
        Hecho con amor para Anto
        <Heart size={12} className="shrink-0 text-rose" aria-hidden="true" />
      </span>
    </footer>
  )
}
