// UI state: sidebar, mobile drawer, toasts, access-matrix modal, active project.
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

let toastId = 0

export const useUiStore = create(
  persist(
    (set, get) => ({
      // persisted
      sidebarCollapsed: false,
      activeProjectId: 'all', // project switcher: 'all' or a project id
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setActiveProject: (id) => set({ activeProjectId: id }),

      // not persisted
      drawerOpen: false,
      matrixOpen: false,
      toasts: [],
      openDrawer: () => set({ drawerOpen: true }),
      closeDrawer: () => set({ drawerOpen: false }),
      openMatrix: () => set({ matrixOpen: true }),
      closeMatrix: () => set({ matrixOpen: false }),

      /** tone: 'success' | 'info' | 'warning' | 'danger' */
      pushToast: ({ title, body, tone = 'info', duration = 3800 }) => {
        const id = ++toastId
        set((s) => ({ toasts: [...s.toasts.slice(-3), { id, title, body, tone }] }))
        setTimeout(() => get().dismissToast(id), duration)
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'ap-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed, activeProjectId: s.activeProjectId }),
    },
  ),
)
