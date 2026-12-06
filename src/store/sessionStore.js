// Mock "session": who is signed in. No tokens, no server — just a user id
// remembered in localStorage so a refresh keeps you signed in.
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { PERSONAS } from '../mock/users'

export const useSessionStore = create(
  persist(
    (set) => ({
      userId: null,
      signIn: (userId) => set({ userId }),
      // Role switcher: jump to the demo persona for that role
      switchRole: (role) => set({ userId: PERSONAS[role] }),
      signOut: () => set({ userId: null }),
    }),
    {
      name: 'ap-session',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ userId: s.userId }),
    },
  ),
)
