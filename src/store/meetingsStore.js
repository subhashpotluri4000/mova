// Meetings (Module E). Everything is simulated in the browser: no camera, microphone, WebRTC or server.
// Meetings and their chat are saved to localStorage; mic / camera / screen-share state is local to the room screen.
// Every action re-checks lib/meetingRules.js and returns { ok, ... }.
import { create } from 'zustand'
import { MEETINGS, MEETING_MESSAGES } from '../mock/meetings'
import { USERS } from '../mock/users'
import { PROJECTS } from '../mock/projects'
import { loadSavedMeetings, saveMeetings } from '../lib/demoStorage'
import { accessibleMeetings, openMeeting, canCreateMeeting, canStartMeeting, canJoinMeeting, canEndMeeting, validateMeeting } from '../lib/meetingRules'
import { validateMessage } from '../lib/chatRules'
import { useSessionStore } from './sessionStore'
import { useProjectsStore } from './projectsStore'

const NOT_FOUND = { ok: false, error: 'We couldn’t find that meeting.' }
const NO_PERMISSION = { ok: false, error: 'You don’t have permission to do that.' }
const newId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

const ctxOf = (meetings) => { const { projects, members } = useProjectsStore.getState(); return { users: USERS, projects, members, meetings } }
const me = () => USERS.find((u) => u.id === useSessionStore.getState().userId) ?? null

const saved = loadSavedMeetings({ projectIds: new Set(PROJECTS.map((p) => p.id)), userIds: new Set(USERS.map((u) => u.id)) })

export const useMeetingsStore = create((set, get) => ({
  meetings: saved?.meetings ?? MEETINGS,
  messages: saved?.messages ?? MEETING_MESSAGES,

  create: (input) => {
    const user = me()
    if (!user || !canCreateMeeting(user)) return NO_PERMISSION
    const ctx = ctxOf(get().meetings)
    const errors = validateMeeting(input, user, ctx)
    if (Object.keys(errors).length) return { ok: false, errors, error: Object.values(errors)[0] }
    const instant = input.mode === 'instant'
    const meeting = {
      id: newId('mt'), project_id: input.project_id, title: input.title.trim(), description: (input.description ?? '').trim(), organizer_id: user.id,
      starts_at: instant ? new Date().toISOString() : new Date(input.starts_at).toISOString(), duration_min: Number(input.duration_min) || 30,
      status: instant ? 'LIVE' : 'SCHEDULED', participant_ids: [user.id, ...new Set(input.participant_ids ?? [])],
    }
    set((s) => ({ meetings: [...s.meetings, meeting] }))
    return { ok: true, meeting }
  },

  /** Start a scheduled meeting (host side): SCHEDULED → LIVE. */
  start: (id) => {
    const user = me(); const ctx = ctxOf(get().meetings)
    const { meeting } = user ? openMeeting(user, id, ctx) : {}
    if (!meeting) return NOT_FOUND
    if (!canStartMeeting(user, meeting, ctx)) return NO_PERMISSION
    set((s) => ({ meetings: s.meetings.map((m) => (m.id === id ? { ...m, status: 'LIVE', starts_at: m.starts_at } : m)) }))
    return { ok: true }
  },

  /** Joining is only allowed while the meeting is live (checked again when the room opens). */
  canJoin: (id) => { const user = me(); const ctx = ctxOf(get().meetings); const { meeting } = user ? openMeeting(user, id, ctx) : {}; return !!meeting && canJoinMeeting(user, meeting, ctx) },

  end: (id) => {
    const user = me(); const { meeting } = user ? openMeeting(user, id, ctxOf(get().meetings)) : {}
    if (!meeting) return NOT_FOUND
    if (!canEndMeeting(user, meeting)) return NO_PERMISSION
    set((s) => ({ meetings: s.meetings.map((m) => (m.id === id ? { ...m, status: 'ENDED' } : m)) }))
    return { ok: true }
  },

  /** Meeting chat: only for people who may join, while the meeting is live. */
  sendMessage: (id, body) => {
    const user = me(); const ctx = ctxOf(get().meetings)
    const { meeting } = user ? openMeeting(user, id, ctx) : {}
    if (!meeting) return NOT_FOUND
    if (!canJoinMeeting(user, meeting, ctx)) return { ok: false, error: 'Meeting chat is open while the meeting is live.' }
    const err = validateMessage(body)
    if (err) return { ok: false, error: err }
    const m = { id: newId('mm'), meeting_id: id, sender_id: user.id, body: body.trim(), at: new Date().toISOString() }
    set((s) => ({ messages: [...s.messages, m] }))
    return { ok: true, message: m }
  },

  /** Simulated participant message (used by the room's fake attendees). The sender must really be allowed in. */
  simulateMessage: (id, senderId, body) => {
    const sender = USERS.find((u) => u.id === senderId); const ctx = ctxOf(get().meetings)
    const { meeting } = sender ? openMeeting(sender, id, ctx) : {}
    if (!meeting || !canJoinMeeting(sender, meeting, ctx)) return NO_PERMISSION
    set((s) => ({ messages: [...s.messages, { id: newId('mm'), meeting_id: id, sender_id: senderId, body, at: new Date().toISOString() }] }))
    return { ok: true }
  },

  visibleTo: (userId) => accessibleMeetings(USERS.find((u) => u.id === userId), ctxOf(get().meetings)),
}))

useMeetingsStore.subscribe((s, prev) => { if (s.meetings !== prev.meetings || s.messages !== prev.messages) saveMeetings(s) })

export const resetMeetings = () => useMeetingsStore.setState({ meetings: MEETINGS, messages: MEETING_MESSAGES })
