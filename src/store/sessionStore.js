// Who is signed in.
//  - mode 'real': a real Supabase account (the browser's Supabase session is the source of truth,
//                 so we do NOT save the user id ourselves).
//  - mode 'demo': a pretend persona with mock data, remembered in localStorage (no real login).
//  - ready: false until we have checked whether a real session exists (so a refresh does not flash the login page).
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { PERSONAS } from '../mock/users'

export const useSessionStore = create(
  persist(
    (set) => ({
      userId: null,
      mode: null,
      ready: false,
      loadError: null, // set when the workspace could not be loaded (bad connection); shows a Try again screen instead of signing the person out
      // Demo sign-in (mock persona)
      signIn: (userId) => set({ userId, mode: 'demo' }),
      // Demo role switcher: jump to the demo persona for that role
      switchRole: (role) => set({ userId: PERSONAS[role], mode: 'demo' }),
      // Real sign-in (called by lib/auth.js after the profile is loaded)
      setReal: (userId) => set({ userId, mode: 'real' }),
      setReady: (ready) => set({ ready }),
      setLoadError: (loadError) => set({ loadError }),
      signOut: () => set({ userId: null, mode: null }),
    }),
    {
      name: 'ap-session',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => (s.mode === 'real' ? {} : { userId: s.userId, mode: s.mode }),
    },
  ),
)
