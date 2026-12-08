import { create } from 'zustand'

export const TOAST_DURATION_MS = 3000

interface ToastState {
  toast: { id: number; message: string } | null
  showToast: (message: string) => void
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
    showToast: (message) => {
      clearTimeout(timer)
      set({ toast: { id: ++nextId, message } })
      timer = setTimeout(dismissToast, TOAST_DURATION_MS)
    },
    dismissToast,
  }
})
