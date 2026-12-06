// Simulated notifications (no server push). Saved in the browser so a client's approval or change request
// still reaches the team after a refresh.
import { create } from 'zustand'
import { NOTIFICATIONS } from '../mock/activity'
import { PROJECTS } from '../mock/projects'
import { loadSavedProjects, loadSavedNotifications, saveNotifications } from '../lib/demoStorage'
import { USERS } from '../mock/users'
import { isEligibleMember } from '../lib/projectRules'

const savedProjects = loadSavedProjects(USERS, isEligibleMember)
const saved = loadSavedNotifications(new Set((savedProjects?.projects ?? PROJECTS).map((p) => p.id)))

export const useNotificationsStore = create((set) => ({
  items: saved ?? NOTIFICATIONS,
  /** Add a simulated notification (newest first). */
  add: (n) => set((s) => ({ items: [{ id: `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString(), read: false, ...n }, ...s.items] })),
  markRead: (id) => set((s) => ({ items: s.items.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
  markAllRead: (ids) => set((s) => ({ items: s.items.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)) })),
}))

useNotificationsStore.subscribe((s, prev) => { if (s.items !== prev.items) saveNotifications(s.items) })
