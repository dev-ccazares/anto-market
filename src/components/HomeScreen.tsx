import { ShoppingBag, Store } from 'lucide-react'
import { BrandMark, BrandTitle } from './Brand'
import { InstallCard } from './InstallCard'
import { HomeTutorial } from './HomeTutorial'
import { AppFooter } from './AppFooter'
import { useAppStore } from '../stores/appStore'
import { useStoreStore } from '../stores/storeStore'
import { speechService } from '../services/audio/speech'
import { unlockAudio } from '../services/audio/sounds'
import { genderCopy } from '../utils/gender'

export function HomeScreen() {
  const setScreen = useAppStore((state) => state.setScreen)
  const theme = useAppStore((state) => state.theme)
  const chefName = useStoreStore((state) => state.identity.chefName)
  const { welcome } = genderCopy(theme)

  const enter = (screen: 'store' | 'customer') => {
    speechService.unlock()
    unlockAudio()
    setScreen(screen)
  }

  return (
    <main className="safe-top safe-bottom flex min-h-svh w-full flex-col items-center justify-center gap-3 px-3 sm:px-4">
      <header className="flex shrink-0 flex-col items-center gap-1">
        <div className="animate-float">
          <BrandMark size="md" className="size-14 sm:size-20" />
        </div>
        <BrandTitle />
      </header>

      <div className="grid min-h-[clamp(9rem,32svh,18rem)] w-full max-w-4xl grid-cols-2 gap-2.5 sm:min-h-[clamp(12rem,45svh,26rem)] sm:gap-5">
        <button
          type="button"
          onClick={() => enter('store')}
          className="group flex h-full min-h-0 flex-col items-center justify-center gap-1.5 rounded-[1.75rem] border-4 border-white bg-gradient-to-b from-blush-soft to-blush px-2 py-2 text-center shadow-[0_6px_0_var(--color-candy)] transition-transform active:translate-y-1.5 active:shadow-none sm:gap-3 sm:rounded-[2rem] sm:px-6 sm:py-6"
        >
          <span className="grid aspect-square w-[34%] min-w-12 max-w-24 place-items-center rounded-full bg-white/80 text-berry shadow-[0_4px_0_var(--color-blush-deep)] transition-transform group-hover:scale-105 sm:shadow-[0_5px_0_var(--color-blush-deep)]">
            <Store className="h-[55%] w-[55%]" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="text-[clamp(1.35rem,5.5vw,2.5rem)] font-black leading-none text-berry">
            Tienda
          </span>
          <span className="text-[clamp(0.65rem,2.4vw,1.125rem)] font-extrabold leading-tight text-ink-soft">
            ¡{welcome}, chef {chefName}!
          </span>
        </button>

        <button
          type="button"
          onClick={() => enter('customer')}
          className="group flex h-full min-h-0 flex-col items-center justify-center gap-1.5 rounded-[1.75rem] border-4 border-white bg-gradient-to-b from-[#d9f4e7] to-[#bcebc9] px-2 py-2 text-center shadow-[0_6px_0_#86c99b] transition-transform active:translate-y-1.5 active:shadow-none sm:gap-3 sm:rounded-[2rem] sm:px-6 sm:py-6"
        >
          <span className="grid aspect-square w-[34%] min-w-12 max-w-24 place-items-center rounded-full bg-white/80 text-[#236d48] shadow-[0_4px_0_#9bd8ae] transition-transform group-hover:scale-105 sm:shadow-[0_5px_0_#9bd8ae]">
            <ShoppingBag className="h-[55%] w-[55%]" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="text-[clamp(1.35rem,5.5vw,2.5rem)] font-black leading-none text-[#236d48]">
            Cliente
          </span>
          <span className="text-[clamp(0.65rem,2.4vw,1.125rem)] font-extrabold leading-tight text-[#4b7c62]">
            ¡Elige tus delicias favoritas!
          </span>
        </button>
      </div>

      <footer className="flex w-full shrink-0 flex-col items-center gap-1.5">
        <HomeTutorial />
        <div className="w-full">
          <InstallCard />
        </div>
        <AppFooter className="mt-2" />
      </footer>
    </main>
  )
}
