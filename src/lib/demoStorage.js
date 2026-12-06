// Saved demo data (localStorage). No backend: this only keeps the browser's copy of the
// mock data so edits survive a refresh. Everything here fails safe — if storage is
// missing, full, or holds garbage, the app simply falls back to the original mock data.
export const STORAGE_KEYS = {
  projects: 'mova:projects',
  members: 'mova:members',
  activity: 'mova:activity',
}
const VERSION = 1

const read = (key) => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || parsed.v !== VERSION || !Array.isArray(parsed.data)) throw new Error('bad shape')
    return parsed.data
  } catch {
    try { localStorage.removeItem(key) } catch { /* ignore */ }
    return null
  }
}

const write = (key, data) => {
  try { localStorage.setItem(key, JSON.stringify({ v: VERSION, data })) } catch { /* storage full/blocked: keep working in memory */ }
}

const isStr = (v) => typeof v === 'string' && v.length > 0
const validProject = (p) =>
  p && isStr(p.id) && isStr(p.name) && isStr(p.slug) && isStr(p.key) && isStr(p.description) &&
  ['CLIENT_WORK', 'INTERNAL_SAAS'].includes(p.type) && ['ACTIVE', 'ARCHIVED'].includes(p.status) &&
  (p.type === 'CLIENT_WORK' ? isStr(p.client) : p.client == null)
const validMember = (m) => m && isStr(m.id) && isStr(m.project_id) && isStr(m.user_id) && typeof m.is_project_lead === 'boolean'
const validActivity = (a) => a && isStr(a.id) && isStr(a.text) && isStr(a.at)

/**
 * Load saved projects + members together. They are only trusted as a pair: every member must point
 * at a real project and a real user, ids must be unique, and no one may break the isolation rule.
 * Anything else → discard both and use the defaults.
 */
export function loadSavedProjects(users, isEligible) {
  const projects = read(STORAGE_KEYS.projects)
  const members = read(STORAGE_KEYS.members)
  if (!projects || !members) return null
  const pIds = new Set(projects.map((p) => p?.id))
  const uById = new Map(users.map((u) => [u.id, u]))
  const pById = new Map(projects.map((p) => [p?.id, p]))
  const seen = new Set()
  const ok =
    projects.every(validProject) && pIds.size === projects.length &&
    members.every((m) => validMember(m) && !seen.has(m.id) && seen.add(m.id) && pById.has(m.project_id) && uById.has(m.user_id) && isEligible(uById.get(m.user_id), pById.get(m.project_id)))
  if (!ok) {
    clearSavedProjects()
    return null
  }
  return { projects, members }
}

export function loadSavedActivity() {
  const a = read(STORAGE_KEYS.activity)
  if (!a) return null
  if (!a.every(validActivity)) {
    try { localStorage.removeItem(STORAGE_KEYS.activity) } catch { /* ignore */ }
    return null
  }
  return a
}

export const saveProjects = (projects, members) => { write(STORAGE_KEYS.projects, projects); write(STORAGE_KEYS.members, members) }
export const saveActivity = (activity) => write(STORAGE_KEYS.activity, activity.slice(0, 400))
export function clearSavedProjects() {
  try { localStorage.removeItem(STORAGE_KEYS.projects); localStorage.removeItem(STORAGE_KEYS.members) } catch { /* ignore */ }
}
export function clearAllSaved() {
  try { Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k)) } catch { /* ignore */ }
}

// ── Phase 2: tasks, sprints, time logs, key counters ────────────────────────
STORAGE_KEYS.tasks = 'mova:tasks'
STORAGE_KEYS.sprints = 'mova:sprints'
STORAGE_KEYS.timelogs = 'mova:timelogs'
STORAGE_KEYS.counters = 'mova:counters'

const STATUSES = ['BACKLOG', 'IN_PROGRESS', 'CODE_REVIEW', 'UAT', 'DONE']
const PRIOS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
const TAGS = ['FEATURE', 'BUG', 'HOTFIX', 'CHORE']
const nullableStr = (v) => v === null || isStr(v)
const validTask = (t) =>
  t && isStr(t.id) && isStr(t.key) && isStr(t.project_id) && isStr(t.title) && typeof (t.description ?? '') === 'string' &&
  STATUSES.includes(t.status) && PRIOS.includes(t.priority) && TAGS.includes(t.tag) && typeof t.is_visible_to_client === 'boolean' &&
  nullableStr(t.assignee_id ?? null) && nullableStr(t.sprint_id ?? null) && nullableStr(t.due_date ?? null) && isStr(t.created_at)
const validSprint = (s) => s && isStr(s.id) && isStr(s.project_id) && isStr(s.name) && isStr(s.starts_at) && isStr(s.ends_at) && ['PLANNED', 'ACTIVE', 'COMPLETED'].includes(s.state)
const validLog = (l) => l && isStr(l.id) && isStr(l.task_id) && isStr(l.user_id) && typeof l.hours_spent === 'number' && l.hours_spent > 0 && typeof l.is_billable === 'boolean' && isStr(l.logged_at)
const validCounter = (c) => Array.isArray(c) && c.length === 2 && isStr(c[0]) && Number.isInteger(c[1]) && c[1] >= 0

/**
 * Load the Module B data as ONE set (tasks + sprints + time logs + key counters). It is only trusted when
 * every record is well-formed and points at a real project/user/task/sprint, with unique ids and keys.
 */
export function loadSavedWork({ projectIds, userIds }) {
  const tasks = read(STORAGE_KEYS.tasks)
  const sprints = read(STORAGE_KEYS.sprints)
  const timeLogs = read(STORAGE_KEYS.timelogs)
  const counters = read(STORAGE_KEYS.counters)
  if (!tasks || !sprints || !timeLogs || !counters) return null
  const sprintById = new Map(sprints.map((s) => [s?.id, s]))
  const taskIds = new Set(tasks.map((t) => t?.id))
  const keys = new Set(tasks.map((t) => t?.key))
  const ok =
    tasks.every((t) => validTask(t) && projectIds.has(t.project_id) && (!t.assignee_id || userIds.has(t.assignee_id)) && (!t.sprint_id || sprintById.get(t.sprint_id)?.project_id === t.project_id)) &&
    taskIds.size === tasks.length && keys.size === tasks.length &&
    sprints.every((s) => validSprint(s) && projectIds.has(s.project_id)) && sprintById.size === sprints.length &&
    timeLogs.every((l) => validLog(l) && taskIds.has(l.task_id) && userIds.has(l.user_id)) && new Set(timeLogs.map((l) => l.id)).size === timeLogs.length &&
    counters.every(validCounter)
  if (!ok) { clearSavedWork(); return null }
  return { tasks, sprints, timeLogs, counters: Object.fromEntries(counters) }
}

export const saveWork = ({ tasks, sprints, timeLogs, counters }) => {
  write(STORAGE_KEYS.tasks, tasks)
  write(STORAGE_KEYS.sprints, sprints)
  write(STORAGE_KEYS.timelogs, timeLogs)
  write(STORAGE_KEYS.counters, Object.entries(counters))
}
export function clearSavedWork() {
  try { [STORAGE_KEYS.tasks, STORAGE_KEYS.sprints, STORAGE_KEYS.timelogs, STORAGE_KEYS.counters].forEach((k) => localStorage.removeItem(k)) } catch { /* ignore */ }
}

// ── Phase 3: notifications (client approvals / change requests reach the team) ──
STORAGE_KEYS.notifications = 'mova:notifications'
const validNotification = (n) =>
  n && isStr(n.id) && isStr(n.type) && isStr(n.title) && typeof n.body === 'string' && isStr(n.at) && typeof n.read === 'boolean' &&
  Array.isArray(n.audience) && n.audience.every(isStr) && isStr(n.project_id)
export function loadSavedNotifications(projectIds) {
  const items = read(STORAGE_KEYS.notifications)
  if (!items) return null
  const ok = items.every((n) => validNotification(n) && projectIds.has(n.project_id)) && new Set(items.map((n) => n.id)).size === items.length
  if (!ok) { try { localStorage.removeItem(STORAGE_KEYS.notifications) } catch { /* ignore */ } return null }
  return items
}
export const saveNotifications = (items) => write(STORAGE_KEYS.notifications, items.slice(0, 100))

// ── Phase 4: chat (direct-message pairs, messages, per-user "last read" markers) ──
STORAGE_KEYS.chatDms = 'mova:chat-dms'
STORAGE_KEYS.chatMessages = 'mova:chat-messages'
STORAGE_KEYS.chatReads = 'mova:chat-reads'
const validDm = (d) => d && isStr(d.id) && Array.isArray(d.user_ids) && d.user_ids.length === 2 && d.user_ids.every(isStr) && d.user_ids[0] !== d.user_ids[1]
const validChatMessage = (m) => m && isStr(m.id) && isStr(m.conversation_id) && isStr(m.sender_id) && typeof m.body === 'string' && m.body.length > 0 && m.body.length <= 2000 && isStr(m.at)
const validRead = (r) => r && isStr(r.user_id) && isStr(r.conversation_id) && isStr(r.at)

/** Chat data is trusted only as ONE set; any bad record, unknown user or duplicate id discards all of it. */
export function loadSavedChat({ userIds }) {
  const dms = read(STORAGE_KEYS.chatDms)
  const messages = read(STORAGE_KEYS.chatMessages)
  const reads = read(STORAGE_KEYS.chatReads)
  if (!dms || !messages || !reads) return null
  const dmIds = new Set(dms.map((d) => d?.id))
  const ok =
    dms.every((d) => validDm(d) && d.user_ids.every((u) => userIds.has(u))) && dmIds.size === dms.length &&
    messages.every((m) => validChatMessage(m) && userIds.has(m.sender_id)) && new Set(messages.map((m) => m.id)).size === messages.length &&
    reads.every((r) => validRead(r) && userIds.has(r.user_id))
  if (!ok) { clearSavedChat(); return null }
  return { dms, messages, reads }
}
export const saveChat = ({ dms, messages, reads }) => {
  write(STORAGE_KEYS.chatDms, dms)
  write(STORAGE_KEYS.chatMessages, messages.slice(-1500))
  write(STORAGE_KEYS.chatReads, reads)
}
export function clearSavedChat() {
  try { [STORAGE_KEYS.chatDms, STORAGE_KEYS.chatMessages, STORAGE_KEYS.chatReads].forEach((k) => localStorage.removeItem(k)) } catch { /* ignore */ }
}

// ── Phase 5: meetings + meeting chat ──
STORAGE_KEYS.meetings = 'mova:meetings'
STORAGE_KEYS.meetingMessages = 'mova:meeting-messages'
const validMeeting = (m) =>
  m && isStr(m.id) && isStr(m.project_id) && isStr(m.title) && typeof m.description === 'string' && isStr(m.organizer_id) && isStr(m.starts_at) &&
  Number.isFinite(m.duration_min) && ['SCHEDULED', 'LIVE', 'ENDED'].includes(m.status) && Array.isArray(m.participant_ids) && m.participant_ids.length > 0 && m.participant_ids.every(isStr)
const validMeetingMsg = (m) => m && isStr(m.id) && isStr(m.meeting_id) && isStr(m.sender_id) && isStr(m.body) && m.body.length <= 2000 && isStr(m.at)
/** Meetings and their chat are trusted only as one set that points at real projects, people and meetings. */
export function loadSavedMeetings({ projectIds, userIds }) {
  const meetings = read(STORAGE_KEYS.meetings)
  const messages = read(STORAGE_KEYS.meetingMessages)
  if (!meetings || !messages) return null
  const ids = new Set(meetings.map((m) => m?.id))
  const ok =
    meetings.every((m) => validMeeting(m) && projectIds.has(m.project_id) && userIds.has(m.organizer_id) && m.participant_ids.every((u) => userIds.has(u)) && m.participant_ids.includes(m.organizer_id)) && ids.size === meetings.length &&
    messages.every((m) => validMeetingMsg(m) && ids.has(m.meeting_id) && userIds.has(m.sender_id)) && new Set(messages.map((m) => m.id)).size === messages.length
  if (!ok) { clearSavedMeetings(); return null }
  return { meetings, messages }
}
export const saveMeetings = ({ meetings, messages }) => { write(STORAGE_KEYS.meetings, meetings); write(STORAGE_KEYS.meetingMessages, messages.slice(-1000)) }
export function clearSavedMeetings() {
  try { [STORAGE_KEYS.meetings, STORAGE_KEYS.meetingMessages].forEach((k) => localStorage.removeItem(k)) } catch { /* ignore */ }
}
