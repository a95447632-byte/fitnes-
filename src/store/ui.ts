import { create } from 'zustand'
import type { CashShift } from '@/shared/types'

interface UiState {
  lang: 'uz' | 'ru'
  setLang: (lang: 'uz' | 'ru') => void
  shift: CashShift | null
  setShift: (shift: CashShift | null) => void
  toast: { id: string; kind: 'success' | 'error' | 'info'; message: string } | null
  pushToast: (kind: 'success' | 'error' | 'info', message: string) => void
  clearToast: () => void
}

export const useUiStore = create<UiState>((set) => ({
  lang: (localStorage.getItem('fitcrm.lang') as 'uz' | 'ru') ?? 'uz',
  setLang: (lang) => {
    localStorage.setItem('fitcrm.lang', lang)
    set({ lang })
  },
  shift: null,
  setShift: (shift) => set({ shift }),
  toast: null,
  pushToast: (kind, message) => {
    const id = Math.random().toString(36).slice(2)
    set({ toast: { id, kind, message } })
    setTimeout(() => {
      set((state) => (state.toast?.id === id ? { toast: null } : state))
    }, 3600)
  },
  clearToast: () => set({ toast: null }),
}))

