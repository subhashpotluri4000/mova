// Notifications. Two sources, like the other stores:
//  - 'demo': simulated in the browser (saved in localStorage so a client's approval still reaches the team after a refresh).
//  - 'real': they come from the database (Phase 5). The database creates them; this store only shows them and marks them read.
import { create } from 'zustand'
import { NOTIFICATIONS } from '../mock/activity'
import { PROJECTS } from '../mock/projects'
import { loadSavedProjects, loadSavedNotifications, saveNotifications } from '../lib/demoStorage'
import { USERS } from '../mock/users'
import { isEligibleMember } from '../lib/projectRules'
import { dbMarkNotificationsRead, dbFetchNotifications, fromNotificationRow } from '../lib/realData'

const savedProjects = loadSavedProjects(USERS, isEligibleMember)
const saved = loadSavedNotifications(new Set((savedProjects?.projects ?? PROJECTS).map((p) => p.id)))

export const useNotificationsStore = create((set, get) => ({
  source: 'demo',
  items: saved ?? NOTIFICATIONS,
  /** Add a simulated notification (newest first). Demo mode only: in real mode the database makes them. */
  add: (n) => {
    if (get().source === 'real') return
    set((s) => ({ items: [{ id: `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString(), read: false, ...n }, ...s.items] }))
  },
  loadReal: (rows) => set({ source: 'real', items: rows }),
  resetToDemo: () => set({ source: 'demo', items: loadSavedNotifications(new Set(PROJECTS.map((p) => p.id))) ?? NOTIFICATIONS }),
  /** Real mode: fetch them again (safety net for a missed live push). */
  refresh: async () => {
    if (get().source !== 'real') return
    const r = await dbFetchNotifications()
    if (r.ok && get().source === 'real') set({ items: r.items })
  },
  /** A new one arrived live from the database. */
  receive: (row) => {
    if (get().source !== 'real' || !row?.id) return
    const n = fromNotificationRow(row)
    set((s) => (s.items.some((x) => x.id === n.id) ? s : { items: [n, ...s.items] }))
  },
  markRead: (id) => {
    set((s) => ({ items: s.items.map((n) => (n.id === id ? { ...n, read: true } : n)) }))
    if (get().source === 'real') dbMarkNotificationsRead({ ids: [id] })
  },
  markAllRead: (ids) => {
    set((s) => ({ items: s.items.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)) }))
    if (get().source === 'real' && ids.length) dbMarkNotificationsRead({ ids })
  },
  /** Opening a chat conversation clears its "new message" notification. */
  markChatRead: (convId) => {
    if (get().source !== 'real' || !get().items.some((n) => n.ref === convId && !n.read)) return
    set((s) => ({ items: s.items.map((n) => (n.ref === convId ? { ...n, read: true } : n)) }))
    dbMarkNotificationsRead({ ref: convId })
  },
}))

useNotificationsStore.subscribe((s, prev) => { if (s.source === 'demo' && s.items !== prev.items) saveNotifications(s.items) })
