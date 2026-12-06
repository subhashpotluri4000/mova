// Everything the Client Portal needs to turn internal data into client-safe wording.
// Clients never see internal statuses (CODE_REVIEW, BACKLOG…), tags, priorities, assignees or developer names.
import { toClientPhase, CLIENT_PHASES } from './constants'

export const phaseMeta = (status) => CLIENT_PHASES.find((p) => p.value === toClientPhase(status))

export const FEEDBACK_MAX = 2000
export const UPDATE_MAX = 500

/** Only a client-visible task on a client project that is in UAT can be decided on. */
export const canDecide = (task, project) =>
  !!task && !!project && project.type === 'CLIENT_WORK' && project.status === 'ACTIVE' && task.is_visible_to_client === true && task.status === 'UAT'

export function validateFeedback(text) {
  const t = (text ?? '').trim()
  if (!t) return 'Please tell us what you’d like changed. Feedback can’t be empty.'
  if (t.length < 5) return 'Please add a little more detail (at least 5 characters).'
  if (t.length > FEEDBACK_MAX) return `Please keep feedback under ${FEEDBACK_MAX} characters.`
  return null
}

const TO_LABEL = { Backlog: 'BACKLOG', 'In Progress': 'IN_PROGRESS', 'Code Review': 'CODE_REVIEW', UAT: 'UAT', Done: 'DONE' }

/** The status a history entry moved a task into (new entries carry `to`; older saved ones only have text). */
export function statusTarget(entry) {
  if (entry.to) return entry.to
  const m = /to (Backlog|In Progress|Code Review|UAT|Done)$/.exec(entry.text ?? '')
  if (m) return TO_LABEL[m[1]]
  if (/^moved to UAT/.test(entry.text ?? '')) return 'UAT'
  if (/approved the release|completed/.test(entry.text ?? '')) return 'DONE'
  return null
}

/**
 * Newest unresolved "changes requested" note for a task, or null. It stays open until the task is
 * back in UAT (resubmitted) or Done.
 */
export function openChangeRequest(task, activity) {
  if (!task || task.status === 'UAT' || task.status === 'DONE') return null
  const mine = activity.filter((a) => a.task_key === task.key && a.project_id === task.project_id) // newest first
  const req = mine.find((a) => a.kind === 'CHANGES_REQUESTED')
  if (!req) return null
  const resubmitted = mine.some((a) => new Date(a.at) > new Date(req.at) && a.kind !== 'CHANGES_REQUESTED' && statusTarget(a) === 'UAT')
  return resubmitted ? null : req
}

/**
 * Client-safe description of one history entry.
 * Internal people are never named: the Project Lead may be, everyone else is "Project team".
 * ctx = { me, users, leadId, taskTitle }
 */
export function clientEvent(entry, { me, users, leadId, taskTitle }) {
  const actor = users.find((u) => u.id === entry.actor_id)
  const isMe = !!me && entry.actor_id === me.id
  const isClientActor = actor?.role === 'CLIENT'
  const who = isMe ? 'You' : isClientActor ? actor.name.split(' ')[0] : entry.actor_id === leadId ? actor.name.split(' ')[0] : 'Project team'
  const name = taskTitle ? `“${taskTitle}”` : 'a deliverable'
  const base = { who, kind: 'info', detail: entry.detail ?? null, whoIsTeam: !isMe && !isClientActor && entry.actor_id !== leadId, actor: isMe || isClientActor || entry.actor_id === leadId ? actor : null }

  if (entry.kind === 'MILESTONE') return { ...base, who: 'Milestone', whoIsTeam: false, actor: null, kind: 'milestone', text: entry.text }
  if (entry.kind === 'UPDATE') return { ...base, kind: 'update', text: 'shared a project update.', detail: entry.text }
  if (entry.kind === 'APPROVED') {
    return isClientActor || isMe
      ? { ...base, kind: 'approved', text: `approved ${name}.` }
      : { ...base, who: 'Project team', whoIsTeam: true, actor: null, kind: 'approved', text: `recorded approval of ${name}.` }
  }
  if (entry.kind === 'CHANGES_REQUESTED') return { ...base, kind: 'changes', text: `requested changes to ${name}.` }
  if (entry.kind === 'REPORTED' || /^reported/.test(entry.text ?? '')) return { ...base, kind: 'info', text: `reported ${name}.` }

  const to = statusTarget(entry)
  if (to === 'UAT') return { ...base, kind: 'review', text: `moved ${name} to Ready for Review.` }
  if (to === 'DONE') return { ...base, kind: 'approved', text: `${name} is now Approved.` }
  if (to === 'IN_PROGRESS' || to === 'CODE_REVIEW') return { ...base, kind: 'progress', text: `is working on ${name}.` }
  if (to === 'BACKLOG') return { ...base, kind: 'info', text: `moved ${name} back to Planned.` }
  return { ...base, kind: 'info', text: `updated ${name}.` }
}

