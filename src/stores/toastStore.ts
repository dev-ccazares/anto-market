import { create } from 'zustand'
import type { LucideIcon } from 'lucide-react'

export const TOAST_DURATION_MS = 3000

interface ToastState {
  toast: { id: number; message: string; icon?: LucideIcon } | null
  showToast: (message: string, icon?: LucideIcon) => void
  dismissToast: () => void
}

export const useToastStore = create<ToastState>((set) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  let nextId = 0

  const dismissToast = () => {
    clearTimeout(timer)
    timer = undefined
    set({ toast: null })
  }

  return {
    toast: null,
    showToast: (message, icon) => {
      clearTimeout(timer)
      set({ toast: { id: ++nextId, message, icon } })
      timer = setTimeout(dismissToast, TOAST_DURATION_MS)
    },
    dismissToast,
  }
})
