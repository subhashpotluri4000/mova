import { TASK_STATUSES, CLIENT_PHASES, toClientPhase } from './constants'

/** Count tasks per internal status (staff view). */
export function pipelineCounts(tasks) {
  return TASK_STATUSES.map((s) => ({ ...s, count: tasks.filter((t) => t.status === s.value).length }))
}

/** Count tasks per client phase (client view). */
export function clientPhaseCounts(tasks) {
  return CLIENT_PHASES.map((p) => ({ ...p, count: tasks.filter((t) => toClientPhase(t.status) === p.value).length }))
}

/** % of tasks DONE — for a client this is only over client-visible tasks. */
export function completion(tasks) {
  if (!tasks.length) return 0
  return Math.round((tasks.filter((t) => t.status === 'DONE').length / tasks.length) * 100)
}

export function sumHours(logs, { billable } = {}) {
  return logs
    .filter((l) => (billable === undefined ? true : l.is_billable === billable))
    .reduce((a, l) => a + l.hours_spent, 0)
}

export const withinDays = (iso, days) => Date.now() - new Date(iso).getTime() <= days * 86400000

/** { pct, done, total } for one project, from an already role-filtered task list. */
export function projectProgress(tasks, projectId) {
  const mine = tasks.filter((t) => t.project_id === projectId)
  const done = mine.filter((t) => t.status === 'DONE').length
  return { pct: mine.length ? Math.round((done / mine.length) * 100) : 0, done, total: mine.length }
}
