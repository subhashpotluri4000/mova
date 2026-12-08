// Who may see and use which conversation. This is the ONE place that decides — the store re-checks it on every
// action, and every screen reads conversations through it, so a hidden button is never the only protection.
//
// Conversations are of two kinds only:
//   channel  one per project and kind:  #project-internal (Admin + Developers)  /  #project-updates (everyone on the project)
//   dm       a 1-on-1 between two people that the rules below allow to talk
import { can, ACTIONS, ROLES, getVisibleProjects } from './permissions'
import { CHANNEL_NAMES } from './constants'

/** Policy (spec §4.4: #project-updates is "accessible to all project members, including CLIENT"). Flip to false for read-only clients. */
export const CLIENT_CAN_POST_UPDATES = true
export const MESSAGE_MAX = 2000

export const channelId = (projectId, kind) => `ch-${projectId}-${kind}`
export const dmId = (a, b) => `dm-${[a, b].sort().join('-')}`
const isStaff = (u) => u.role === ROLES.ADMIN || u.role === ROLES.DEV

/** A project's lead (display label only) as a user, or null. */
export const leadOf = (projectId, { members, users }) => {
  const m = members.find((x) => x.project_id === projectId && x.is_project_lead)
  return m ? users.find((u) => u.id === m.user_id) ?? null : null
}

/** Channels a project owns. Internal SaaS projects have no client, so they get no #project-updates channel. */
export function channelsOf(project) {
  const base = { type: 'channel', project_id: project.id }
  const list = [{ ...base, id: channelId(project.id, 'internal'), kind: 'internal', name: CHANNEL_NAMES.INTERNAL, description: `Internal discussion for ${project.name}. Admins and Developers only.` }]
  if (project.type === 'CLIENT_WORK') list.push({ ...base, id: channelId(project.id, 'updates'), kind: 'updates', name: CHANNEL_NAMES.CLIENT, description: `Project updates shared with ${project.client}.` })
  return list
}

/**
 * May `me` start / keep a 1-on-1 with `other`?
 *  - Admin/Developer with Admin/Developer: only if they share a project (Admins share every project).
 *  - Client with staff: only when that person is the Project Lead of an ACTIVE project the client belongs to.
 *  - Client with client: never.
 */
export function canDirectMessage(me, other, ctx) {
  if (!me || !other || me.id === other.id) return false
  if (isStaff(me) && isStaff(other)) {
    const mine = new Set(getVisibleProjects(me, ctx.projects, ctx.members).map((p) => p.id))
    return getVisibleProjects(other, ctx.projects, ctx.members).some((p) => mine.has(p.id))
  }
  const [client, staff] = me.role === ROLES.CLIENT ? [me, other] : [other, me]
  if (client.role !== ROLES.CLIENT || !isStaff(staff)) return false
  return ctx.projects.some((p) => p.status === 'ACTIVE' && p.type === 'CLIENT_WORK' &&
    ctx.members.some((m) => m.project_id === p.id && m.user_id === client.id) &&
    ctx.members.some((m) => m.project_id === p.id && m.user_id === staff.id && m.is_project_lead))
}

/** The people `me` is allowed to message (used by the "New message" picker). */
export const dmPeers = (me, ctx) => ctx.users.filter((u) => canDirectMessage(me, u, ctx))

/**
 * Every conversation this user may open, as descriptors. `ctx` = { users, projects, members, dms }.
 * Anything not returned here does not exist as far as this user is concerned.
 */
export function accessibleConversations(me, ctx) {
  if (!me) return []
  const out = []
  getVisibleProjects(me, ctx.projects, ctx.members).forEach((project) => {
    channelsOf(project).forEach((c) => {
      const allowed = c.kind === 'internal' ? can(me.role, ACTIONS.ACCESS_INTERNAL_CHANNEL) : can(me.role, ACTIONS.ACCESS_CLIENT_CHANNEL)
      if (allowed) out.push({ ...c, project, archived: project.status === 'ARCHIVED' })
    })
  })
  ctx.dms.forEach((d) => {
    if (!d.user_ids.includes(me.id)) return
    const other = ctx.users.find((u) => u.id === d.user_ids.find((id) => id !== me.id))
    if (other && canDirectMessage(me, other, ctx)) out.push({ type: 'dm', id: d.id, kind: 'dm', name: other.name, description: other.title, other_id: other.id, user_ids: d.user_ids, archived: false })
  })
  return out
}

/** The single gate for opening a conversation by id. Returns { conv } or { status: 404 | 403 }. */
export function openConversation(me, id, ctx) {
  const ok = accessibleConversations(me, ctx).find((c) => c.id === id)
  if (ok) return { conv: ok }
  const exists = ctx.dms.some((d) => d.id === id) || ctx.projects.some((p) => channelsOf(p).some((c) => c.id === id))
  return { status: exists ? 403 : 404 }
}

/** Can `me` post in this (already accessible) conversation? */
export function canPost(me, conv) {
  if (!conv) return { ok: false, reason: 'Conversation not found.' }
  if (conv.archived) return { ok: false, reason: 'This project is archived, so its channels are read-only.' }
  if (conv.kind === 'updates' && me.role === ROLES.CLIENT && !CLIENT_CAN_POST_UPDATES) return { ok: false, reason: 'Only the project team can post in this channel.' }
  return { ok: true }
}

export function validateMessage(body) {
  const t = (body ?? '').trim()
  if (!t) return 'Write a message first.'
  if (t.length > MESSAGE_MAX) return `Keep messages under ${MESSAGE_MAX} characters.`
  return null
}

/**
 * How a sender appears to the viewer. Clients only ever learn the names of their own company's people and their
 * Project Lead; every other agency person shows as "Project team" (same rule as the Client Portal feed).
 */
export function senderView(sender, viewer, leadId) {
  // A client is never allowed to look up agency staff other than their Project Lead, so those senders arrive as unknown.
  if (!sender) return viewer.role === ROLES.CLIENT ? { name: 'Project team', user: null, hidden: true } : { name: 'Unknown', user: null, hidden: false }
  if (sender.id === viewer.id) return { name: 'You', user: sender, hidden: false, mine: true }
  if (viewer.role !== ROLES.CLIENT || sender.role === ROLES.CLIENT || sender.id === leadId) return { name: sender.name, user: sender, hidden: false }
  return { name: 'Project team', user: null, hidden: true }
}
