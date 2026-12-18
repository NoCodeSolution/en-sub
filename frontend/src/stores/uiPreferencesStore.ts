import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UiPreferencesState {
  ambientEnabled: boolean
  setAmbientEnabled: (enabled: boolean) => void
}

export const useUiPreferencesStore = create<UiPreferencesState>()(
  persist(
    (set) => ({
      ambientEnabled: true,
      setAmbientEnabled: (ambientEnabled) => set({ ambientEnabled }),
    }),
    {
      name: 'ensub.ui-preferences',
      version: 1,
    },
  ),
)
