import { TASK_STATUSES } from './constants'

export const EMPTY_FILTERS = { q: '', priority: '', tag: '', assignee: '', sprint: '', project: '' }

const PRIORITY_RANK = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }
export const byPriority = (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || b.created_at.localeCompare(a.created_at)

/**
 * Shared by Board, Backlog and My Tasks.
 *   assignee: '' (anyone) | 'none' (unassigned) | a user id
 *   sprint:   '' (any) | 'none' (not in a sprint) | 'active' (the active sprint) | a sprint id
 */
export function filterTasks(tasks, f, sprints = []) {
  const q = (f.q ?? '').trim().toLowerCase()
  const activeIds = new Set(sprints.filter((s) => s.state === 'ACTIVE').map((s) => s.id))
  return tasks.filter((t) => {
    if (q && !(t.title.toLowerCase().includes(q) || t.key.toLowerCase().includes(q))) return false
    if (f.project && t.project_id !== f.project) return false
    if (f.priority && t.priority !== f.priority) return false
    if (f.tag && t.tag !== f.tag) return false
    if (f.assignee === 'none' ? t.assignee_id : f.assignee && t.assignee_id !== f.assignee) return false
    if (f.sprint === 'none' && t.sprint_id) return false
    if (f.sprint === 'active' && !activeIds.has(t.sprint_id)) return false
    if (f.sprint && !['none', 'active'].includes(f.sprint) && t.sprint_id !== f.sprint) return false
    return true
  })
}

export const hasFilters = (f) => Object.values(f).some(Boolean)
export const columnsFor = (tasks) => TASK_STATUSES.map((s) => ({ ...s, tasks: tasks.filter((t) => t.status === s.value) }))
