import { create } from 'zustand'
import { speechService } from '../services/audio/speech'
import { STORAGE_KEYS, readString, writeString } from '../utils/localStore'

export type AppScreen = 'home' | 'store' | 'customer'

interface AppState {
  screen: AppScreen
  soundEnabled: boolean
  setScreen: (screen: AppScreen) => void
  setSoundEnabled: (enabled: boolean) => void
  toggleSound: () => void
}

const initialSound = readString(STORAGE_KEYS.soundEnabled) !== 'false'
speechService.setEnabled(initialSound)

export const useAppStore = create<AppState>((set, get) => ({
  screen: 'home',
  soundEnabled: initialSound,
  setScreen: (screen) => set({ screen }),
  setSoundEnabled: (enabled) => {
    speechService.setEnabled(enabled)
    writeString(STORAGE_KEYS.soundEnabled, String(enabled))
    set({ soundEnabled: enabled })
  },
  toggleSound: () => {
    const next = !get().soundEnabled
    get().setSoundEnabled(next)
  },
}))
