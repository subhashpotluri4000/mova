// Who may see, start, join and invite to meetings. Built on the existing permission matrix
// (VIDEO_START / VIDEO_JOIN) plus project isolation; the store re-checks everything here on every action.
import { can, ACTIONS, ROLES, getVisibleProjects } from './permissions'
import { senderView, leadOf } from './chatRules'

export const TITLE_MAX = 80
export const DESC_MAX = 500
const isStaff = (u) => u.role === ROLES.ADMIN || u.role === ROLES.DEV

export const canCreateMeeting = (me) => !!me && can(me.role, ACTIONS.VIDEO_START)

/** Meetings this person may see. Clients: only meetings of their own projects that they are invited to. */
export function accessibleMeetings(me, ctx) {
  if (!me || !can(me.role, ACTIONS.VIDEO_JOIN)) return []
  const visible = new Set(getVisibleProjects(me, ctx.projects, ctx.members).map((p) => p.id))
  return ctx.meetings.filter((m) => visible.has(m.project_id) && (me.role !== ROLES.CLIENT || m.participant_ids.includes(me.id)))
}

/** The single gate for opening a meeting by id: { meeting } or { status: 403 | 404 }. */
export function openMeeting(me, id, ctx) {
  const meeting = accessibleMeetings(me, ctx).find((m) => m.id === id)
  if (meeting) return { meeting }
  return { status: ctx.meetings.some((m) => m.id === id) ? 403 : 404 }
}

const projectOf = (m, ctx) => ctx.projects.find((p) => p.id === m.project_id)
export const isActiveProject = (m, ctx) => projectOf(m, ctx)?.status === 'ACTIVE'

export const canStartMeeting = (me, m, ctx) => can(me.role, ACTIONS.VIDEO_START) && m.status === 'SCHEDULED' && isActiveProject(m, ctx)
export const canJoinMeeting = (me, m, ctx) => can(me.role, ACTIONS.VIDEO_JOIN) && m.status === 'LIVE' && isActiveProject(m, ctx)
export const canEndMeeting = (me, m) => m.status === 'LIVE' && (me.role === ROLES.ADMIN || m.organizer_id === me.id)

/**
 * People `me` may invite to a meeting on `project`.
 *  - Admin / Developer: the project's members.
 *  - Client: only their Project Lead and people from their own company on that project.
 */
export function inviteable(me, project, ctx) {
  if (!me || !project) return []
  const mem = ctx.members.filter((m) => m.project_id === project.id).map((m) => ctx.users.find((u) => u.id === m.user_id)).filter((u) => u && u.id !== me.id)
  if (isStaff(me)) return mem
  const lead = leadOf(project.id, ctx)
  return mem.filter((u) => u.role === ROLES.CLIENT || u.id === lead?.id)
}

/** Projects `me` may start a meeting in (active only). */
export const meetingProjects = (me, ctx) => (canCreateMeeting(me) ? getVisibleProjects(me, ctx.projects, ctx.members).filter((p) => p.status === 'ACTIVE') : [])

export function validateMeeting(input, me, ctx) {
  const e = {}
  const title = (input.title ?? '').trim()
  if (!title) e.title = 'Give the meeting a title.'
  else if (title.length > TITLE_MAX) e.title = `Keep the title under ${TITLE_MAX} characters.`
  if ((input.description ?? '').length > DESC_MAX) e.description = `Keep the description under ${DESC_MAX} characters.`
  const project = meetingProjects(me, ctx).find((p) => p.id === input.project_id)
  if (!project) e.project_id = 'Choose one of your active projects.'
  if (input.mode === 'scheduled') {
    const t = new Date(input.starts_at)
    if (!input.starts_at || Number.isNaN(t.getTime())) e.starts_at = 'Pick a date and time.'
    else if (t.getTime() < Date.now() - 60000) e.starts_at = 'Pick a time in the future.'
  } else if (input.mode !== 'instant') e.mode = 'Choose instant or scheduled.'
  if (project) {
    const allowed = new Set(inviteable(me, project, ctx).map((u) => u.id))
    if ((input.participant_ids ?? []).some((id) => !allowed.has(id))) e.participant_ids = 'You can’t invite one of those people.'
  }
  return e
}

/**
 * Who a viewer may see in a meeting. Clients only ever see the Project Lead, their own company's people and
 * themselves; every other agency person is hidden (not even named). `hiddenCount` is never shown to clients.
 */
export function visibleParticipants(meeting, viewer, ctx) {
  const lead = leadOf(meeting.project_id, ctx)
  const all = meeting.participant_ids.map((id) => ctx.users.find((u) => u.id === id)).filter(Boolean)
  if (viewer.role !== ROLES.CLIENT) return all
  return all.filter((u) => u.id === viewer.id || u.role === ROLES.CLIENT || u.id === lead?.id)
}

/** The organizer as this viewer may see them ("Project team" for non-lead staff, to a client). */
export function organizerView(meeting, viewer, ctx) {
  return senderView(ctx.users.find((u) => u.id === meeting.organizer_id), viewer, leadOf(meeting.project_id, ctx)?.id)
}
