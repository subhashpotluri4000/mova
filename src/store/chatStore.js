// Chat (Module D). Two sources, like the other stores:
//  - 'demo': everything is simulated in the browser (messages in localStorage, replies from a timer, fake presence).
//  - 'real': messages live in the database (Phase 5). The database's row security decides who may read or post;
//           no simulated replies, typing or presence in this mode.
//
// Like the other stores, EVERY action re-checks the central rules in lib/chatRules.js (can this person open this
// conversation? may they post?) and returns { ok, ... } — so the UI hiding a button is never the only protection.
import { create } from 'zustand'
import { DMS, MESSAGES, UNREAD_OVERRIDES } from '../mock/chat'
import { USERS } from '../mock/users'
import { PROJECTS, PROJECT_MEMBERS } from '../mock/projects'
import { loadSavedChat, saveChat, loadSavedProjects } from '../lib/demoStorage'
import { isEligibleMember } from '../lib/projectRules'
import { accessibleConversations, openConversation, canPost, canDirectMessage, validateMessage, dmId, leadOf } from '../lib/chatRules'
import { useSessionStore } from './sessionStore'
import { useProjectsStore } from './projectsStore'
import { useNotificationsStore } from './notificationsStore'
import { dbSendMessage, dbMarkRead, dbRefreshMessages, fromMessageRow } from '../lib/realData'

const NOT_FOUND = { ok: false, error: 'We couldn’t find that conversation.' }
const newId = () => `cm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

const ctxOf = (dms) => {
  const { projects, members } = useProjectsStore.getState()
  return { users: USERS, projects, members, dms }
}

/** Everyone starts "caught up" on every conversation they can open, except the few demo unread overrides. */
function seedReads(dms, projects, members) {
  const now = new Date().toISOString()
  const ctx = { users: USERS, projects, members, dms }
  const over = new Map(UNREAD_OVERRIDES.map((o) => [`${o.user_id}|${o.conversation_id}`, o.at]))
  return USERS.flatMap((u) => accessibleConversations(u, ctx).map((c) => ({ user_id: u.id, conversation_id: c.id, at: over.get(`${u.id}|${c.id}`) ?? now })))
}

export const defaultChat = (projects = PROJECTS, members = PROJECT_MEMBERS) => ({ dms: DMS, messages: MESSAGES, reads: seedReads(DMS, projects, members) })

const savedProjects = loadSavedProjects(USERS, isEligibleMember)
const saved = loadSavedChat({ userIds: new Set(USERS.map((u) => u.id)) })
const start = saved ?? defaultChat(savedProjects?.projects, savedProjects?.members)

const REPLIES = {
  internal: ['Got it, thanks.', 'On it.', 'Sounds good. I’ll check and report back.', 'Noted. Let’s sync after standup.', 'Makes sense to me.'],
  updates: ['Thanks for the update!', 'Great, thank you. We’ll take a look.', 'Perfect, that works for us.', 'Appreciated. Let us know if you need anything from our side.'],
  dm: ['Sounds good!', 'Thanks, will do.', 'Got it. Give me a few minutes.', 'Sure, happy to help with that.', 'Makes sense, thanks for letting me know.'],
}
const pick = (a) => a[Math.floor(Math.random() * a.length)]

const timers = new Set()
let presenceTimer = null

export const useChatStore = create((set, get) => {
  const lastReadOf = (userId, convId) => get().reads.find((r) => r.user_id === userId && r.conversation_id === convId)?.at ?? null

  /** Who (if anyone) answers a message from `me` in `conv`: an online person who may legitimately be in it. */
  const responderFor = (me, conv) => {
    const ctx = ctxOf(get().dms)
    const online = (u) => (get().presence[u.id] ?? u.presence) === 'online'
    const candidates = conv.type === 'dm'
      ? USERS.filter((u) => u.id === conv.other_id)
      : USERS.filter((u) => u.id !== me.id && accessibleConversations(u, ctx).some((c) => c.id === conv.id) && (conv.kind === 'updates' ? (me.role === 'CLIENT' ? u.role !== 'CLIENT' : u.role === 'CLIENT' || me.role !== 'CLIENT') : u.role !== 'CLIENT'))
    // in a client channel a client post is answered by the Project Lead when possible
    const pool = candidates.filter(online)
    const lead = conv.project_id ? leadOf(conv.project_id, ctx) : null
    return pool.find((u) => u.id === lead?.id) ?? (pool.length ? pick(pool) : null)
  }

  const deliver = (convId, senderId, body) => {
    const m = { id: newId(), conversation_id: convId, sender_id: senderId, body, at: new Date().toISOString() }
    set((s) => ({ messages: [...s.messages, m] }))
    return m
  }

  return {
    ...start,
    source: 'demo', // 'demo' | 'real'
    typing: {}, // { [conversationId]: userId } — never saved
    presence: {}, // { [userId]: 'online' | 'away' | 'offline' } overrides the mock presence — never saved

    /** Switch to the real database chat (called by auth.js after sign-in). */
    loadReal: ({ messages, dms, reads }) => {
      timers.forEach(clearTimeout); timers.clear()
      set({ source: 'real', messages, dms, reads, typing: {}, presence: {} })
    },
    resetToDemo: () => {
      const { projects, members } = useProjectsStore.getState()
      set({ source: 'demo', ...(loadSavedChat({ userIds: new Set(USERS.map((u) => u.id)) }) ?? defaultChat(projects, members)), typing: {}, presence: {} })
    },
    /** Real mode: fetch the newest messages again (until live updates arrive in the next piece). */
    refresh: async () => {
      if (get().source !== 'real') return
      const r = await dbRefreshMessages()
      if (!r.ok || get().source !== 'real') return
      set((s) => ({ messages: r.messages, dms: [...s.dms, ...r.dms.filter((d) => !s.dms.some((x) => x.id === d.id))] }))
    },

    /** Real mode: a new message arrived live from the database. */
    receive: (row) => {
      if (get().source !== 'real' || !row?.id) return
      const m = fromMessageRow(row)
      set((s) => {
        if (s.messages.some((x) => x.id === m.id)) return s
        const dm = row.kind === 'dm' && !s.dms.some((d) => d.id === m.conversation_id) ? [{ id: m.conversation_id, user_ids: [row.dm_a, row.dm_b] }] : []
        return { messages: [...s.messages, m], dms: [...s.dms, ...dm] }
      })
    },

    /** Conversations the signed-in person may open (the single source for lists, search, badges). */
    conversationsFor: (userId) => accessibleConversations(USERS.find((u) => u.id === userId), ctxOf(get().dms)),

    unreadCount: (userId, convId) => {
      const last = lastReadOf(userId, convId)
      return get().messages.filter((m) => m.conversation_id === convId && m.sender_id !== userId && (!last || m.at > last)).length
    },
    totalUnread: (userId) => {
      const me = USERS.find((u) => u.id === userId)
      if (!me) return 0
      return accessibleConversations(me, ctxOf(get().dms)).reduce((n, c) => n + get().unreadCount(userId, c.id), 0)
    },

    markRead: (convId) => {
      const me = USERS.find((u) => u.id === useSessionStore.getState().userId)
      if (!me || !openConversation(me, convId, ctxOf(get().dms)).conv) return NOT_FOUND
      const latest = get().messages.filter((m) => m.conversation_id === convId).reduce((a, m) => (m.at > a ? m.at : a), '')
      const cur = lastReadOf(me.id, convId)
      if (latest && (!cur || latest > cur)) {
        set((s) => ({ reads: [...s.reads.filter((r) => !(r.user_id === me.id && r.conversation_id === convId)), { user_id: me.id, conversation_id: convId, at: latest }] }))
        if (get().source === 'real') dbMarkRead(me.id, convId, latest)
      }
      if (get().source === 'real') useNotificationsStore.getState().markChatRead(convId)
      return { ok: true }
    },

    send: (convId, body) => {
      const me = USERS.find((u) => u.id === useSessionStore.getState().userId)
      if (!me) return { ok: false, error: 'Please sign in again.' }
      const { conv } = openConversation(me, convId, ctxOf(get().dms))
      if (!conv) return NOT_FOUND
      const gate = canPost(me, conv)
      if (!gate.ok) return { ok: false, error: gate.reason }
      const err = validateMessage(body)
      if (err) return { ok: false, errors: { body: err }, error: err }
      if (get().source === 'real') {
        // Real chat: the database stores it (and re-checks every rule). The screen shows it once it is saved.
        return dbSendMessage(conv, body.trim()).then((r) => {
          if (!r.ok) return { ok: false, error: r.error }
          set((s) => (s.messages.some((m) => m.id === r.message.id) ? s : { messages: [...s.messages, r.message] }))
          get().markRead(convId)
          return { ok: true, message: r.message }
        })
      }
      const msg = deliver(convId, me.id, body.trim())
      get().markRead(convId)

      // Simulated reply: only if somebody allowed in this conversation is "online", and never in archived channels.
      const responder = responderFor(me, conv)
      if (responder && !conv.archived) {
        const t1 = setTimeout(() => {
          set((s) => ({ typing: { ...s.typing, [convId]: responder.id } }))
          const t2 = setTimeout(() => {
            set((s) => { const { [convId]: _gone, ...rest } = s.typing; return { typing: rest } })
            deliver(convId, responder.id, pick(REPLIES[conv.type === 'dm' ? 'dm' : conv.kind]))
            timers.delete(t2)
          }, 900 + Math.random() * 1500)
          timers.add(t2)
          timers.delete(t1)
        }, 500 + Math.random() * 600)
        timers.add(t1)
      }
      return { ok: true, message: msg }
    },

    /** Open (or create) a 1-on-1 with `otherId`, if the rules allow it. Returns { ok, id }. */
    startDm: (otherId) => {
      const me = USERS.find((u) => u.id === useSessionStore.getState().userId)
      const other = USERS.find((u) => u.id === otherId)
      if (!me || !other || !canDirectMessage(me, other, ctxOf(get().dms))) return { ok: false, error: 'You can’t message that person.' }
      const id = dmId(me.id, other.id)
      if (!get().dms.some((d) => d.id === id)) set((s) => ({ dms: [...s.dms, { id, user_ids: [me.id, other.id].sort() }] }))
      return { ok: true, id }
    },

    presenceOf: (user) => get().presence[user.id] ?? user.presence,

    /** Fake presence: every so often a staff member goes online/away/offline. Returns a stop function. */
    startPresenceSim: () => {
      if (presenceTimer || get().source === 'real') return () => {}
      const tick = () => {
        const staff = USERS.filter((u) => u.role !== 'CLIENT' && u.id !== useSessionStore.getState().userId)
        const u = pick(staff)
        const next = pick(['online', 'online', 'away', 'offline'])
        set((s) => ({ presence: { ...s.presence, [u.id]: next } }))
        presenceTimer = setTimeout(tick, 20000 + Math.random() * 10000)
      }
      presenceTimer = setTimeout(tick, 15000)
      return () => { clearTimeout(presenceTimer); presenceTimer = null }
    },
  }
})

useChatStore.subscribe((s, prev) => {
  if (s.source === 'demo' && (s.dms !== prev.dms || s.messages !== prev.messages || s.reads !== prev.reads)) saveChat(s)
})

/** Reset Demo Data hook: back to the seeded conversations (and cancel any pending simulated replies). */
export function resetChat() {
  timers.forEach(clearTimeout); timers.clear()
  const { projects, members } = useProjectsStore.getState()
  if (useChatStore.getState().source === 'real') return
  useChatStore.setState({ ...defaultChat(projects, members), typing: {}, presence: {} })
}
