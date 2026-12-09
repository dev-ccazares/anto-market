import { create } from 'zustand'
import { speechService } from '../services/audio/speech'
import { STORAGE_KEYS, readString, writeString } from '../utils/localStore'

export type AppScreen = 'home' | 'store' | 'customer'
export type ThemeChoice = 'girl' | 'boy'

interface AppState {
  screen: AppScreen
  theme: ThemeChoice | null
  soundEnabled: boolean
  setScreen: (screen: AppScreen) => void
  setTheme: (theme: ThemeChoice) => void
  setSoundEnabled: (enabled: boolean) => void
  toggleSound: () => void
}

function readTheme(): ThemeChoice | null {
  const value = readString(STORAGE_KEYS.theme)
  return value === 'girl' || value === 'boy' ? value : null
}

/** Applies the palette on <html> so every Tailwind token follows the choice. */
export function applyTheme(theme: ThemeChoice | null): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (theme) root.dataset.theme = theme
  else delete root.dataset.theme
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'boy' ? '#cfe8ff' : '#ffd0e5')
}

const initialTheme = readTheme()
applyTheme(initialTheme)
const initialSound = readString(STORAGE_KEYS.soundEnabled) !== 'false'
speechService.setEnabled(initialSound)

export const useAppStore = create<AppState>((set, get) => ({
  screen: 'home',
  theme: initialTheme,
  soundEnabled: initialSound,
  setScreen: (screen) => set({ screen }),
  setTheme: (theme) => {
    writeString(STORAGE_KEYS.theme, theme)
    applyTheme(theme)
    set({ theme })
  },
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
