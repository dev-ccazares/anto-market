import { ShoppingBag, Store } from 'lucide-react'
import { BrandMark, BrandTitle } from './Brand'
import { InstallCard } from './InstallCard'
import { useAppStore } from '../stores/appStore'
import { speechService } from '../services/audio/speech'
import { unlockAudio } from '../services/audio/sounds'

export function HomeScreen() {
  const setScreen = useAppStore((state) => state.setScreen)

  const enter = (screen: 'store' | 'customer') => {
    speechService.unlock()
    unlockAudio()
    setScreen(screen)
  }

  return (
    <main className="safe-top safe-bottom flex min-h-svh flex-col items-center justify-center px-4 py-8">
      <div className="animate-float">
        <BrandMark size="lg" />
      </div>
      <div className="mt-4">
        <BrandTitle />
      </div>

      <div className="mt-8 grid w-full max-w-4xl gap-4 sm:grid-cols-2 sm:gap-6">
        <button
          type="button"
          onClick={() => enter('store')}
          className="group flex min-h-60 flex-col items-center justify-center gap-3 rounded-[2rem] border-4 border-white bg-gradient-to-b from-[#ffe1ee] to-[#ffd0e5] px-6 py-8 text-center shadow-[0_8px_0_#e4b9cf] transition-transform active:translate-y-1.5 active:shadow-none"
        >
          <span className="grid size-28 place-items-center rounded-full bg-white/80 text-berry shadow-[0_5px_0_#f3b6d1] transition-transform group-hover:scale-105">
            <Store size={64} strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="text-4xl font-black text-berry">Tienda</span>
          <span className="text-lg font-extrabold text-ink-soft">¡Bienvenida, chef Anto!</span>
        </button>

        <button
          type="button"
          onClick={() => enter('customer')}
          className="group flex min-h-60 flex-col items-center justify-center gap-3 rounded-[2rem] border-4 border-white bg-gradient-to-b from-[#d9f4e7] to-[#bcebc9] px-6 py-8 text-center shadow-[0_8px_0_#86c99b] transition-transform active:translate-y-1.5 active:shadow-none"
        >
          <span className="grid size-28 place-items-center rounded-full bg-white/80 text-[#236d48] shadow-[0_5px_0_#9bd8ae] transition-transform group-hover:scale-105">
            <ShoppingBag size={64} strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="text-4xl font-black text-[#236d48]">Cliente</span>
          <span className="text-lg font-extrabold text-[#4b7c62]">¡Elige tus delicias favoritas!</span>
        </button>
      </div>

      <p className="mt-8 text-center text-sm font-bold text-ink-soft">
        Hecho con amor para Anto 💗
      </p>
      <InstallCard />
    </main>
  )
}
