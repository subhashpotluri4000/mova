// Reusable hooks that turn raw store state into "what THIS user may see".
// All the isolation rules (project membership, client visibility) live here,
// so no page can accidentally leak internal data to a client.
import { useMemo } from 'react'
import { useSessionStore } from './sessionStore'
import { useProjectsStore } from './projectsStore'
import { useTasksStore } from './tasksStore'
import { useUiStore } from './uiStore'
import { getVisibleProjects, can, ACTIONS, ROLES } from '../lib/permissions'
import { openChangeRequest } from '../lib/clientPortal'

export function useCurrentUser() {
  const userId = useSessionStore((s) => s.userId)
  const users = useProjectsStore((s) => s.users)
  return useMemo(() => users.find((u) => u.id === userId) ?? null, [users, userId])
}

export const useRole = () => useCurrentUser()?.role ?? null

/** Convenience: `const allowed = useCan(ACTIONS.LOG_TIME)` */
export function useCan(action) {
  return can(useRole(), action)
}

/** Projects this user may see (Admin: all · others: memberships only). */
export function useVisibleProjects() {
  const user = useCurrentUser()
  const projects = useProjectsStore((s) => s.projects)
  const members = useProjectsStore((s) => s.members)
  return useMemo(() => getVisibleProjects(user, projects, members), [user, projects, members])
}

export function useProjectMembers(projectId) {
  const members = useProjectsStore((s) => s.members)
  const users = useProjectsStore((s) => s.users)
  return useMemo(
    () =>
      members
        .filter((m) => m.project_id === projectId)
        .map((m) => ({ ...m, user: users.find((u) => u.id === m.user_id) }))
        .filter((m) => m.user),
    [members, users, projectId],
  )
}

/** Active projects only — what the switcher, sidebar and dashboard work with. */
export function useActiveProjects() {
  const visible = useVisibleProjects()
  return useMemo(() => visible.filter((p) => p.status === 'ACTIVE'), [visible])
}

/**
 * Every task this user may see across their projects. Clients only get
 * client-visible tasks (Spec §4.2 — is_visible_to_client).
 */
export function useVisibleTasks() {
  const user = useCurrentUser()
  const visible = useVisibleProjects()
  const allTasks = useTasksStore((s) => s.tasks)
  return useMemo(() => {
    const ids = new Set(visible.map((p) => p.id))
    const isClient = user?.role === ROLES.CLIENT
    return allTasks.filter((t) => ids.has(t.project_id) && (!isClient || t.is_visible_to_client))
  }, [user, visible, allTasks])
}

/** Sprints are internal planning data: staff see those of their projects, clients see none. */
export function useVisibleSprints() {
  const user = useCurrentUser()
  const visible = useVisibleProjects()
  const sprints = useTasksStore((s) => s.sprints)
  return useMemo(() => {
    if (!user || user.role === ROLES.CLIENT) return []
    const ids = new Set(visible.map((p) => p.id))
    return sprints.filter((s) => ids.has(s.project_id))
  }, [user, visible, sprints])
}

/** The project's Project Lead (a display label only). */
export function useProjectLead(projectId) {
  const members = useProjectMembers(projectId)
  return useMemo(() => members.find((m) => m.is_project_lead)?.user ?? null, [members])
}

/**
 * Activity this user may see. Clients: only client-safe entries, in their own projects, and (when an entry is about
 * a task) only for tasks they can see. Entries without a task (project updates, milestones) are fine if client-safe.
 */
export function useVisibleActivity() {
  const user = useCurrentUser()
  const tasks = useVisibleTasks()
  const projects = useVisibleProjects()
  const activity = useTasksStore((s) => s.activity)
  return useMemo(() => {
    if (user?.role !== ROLES.CLIENT) return activity
    const keys = new Set(tasks.map((t) => `${t.project_id}:${t.key}`))
    const pids = new Set(projects.map((p) => p.id))
    return activity.filter((a) => a.visible_to_client && pids.has(a.project_id) && (!a.task_key || keys.has(`${a.project_id}:${a.task_key}`)))
  }, [user, tasks, projects, activity])
}

/** Newest unresolved client change-request note per task key (`projectId:key` → entry). Staff only. */
export function useOpenChangeRequests() {
  const user = useCurrentUser()
  const tasks = useTasksStore((s) => s.tasks)
  const activity = useTasksStore((s) => s.activity)
  return useMemo(() => {
    const map = new Map()
    if (!user || user.role === ROLES.CLIENT) return map
    tasks.forEach((t) => { const r = openChangeRequest(t, activity); if (r) map.set(t.id, r) })
    return map
  }, [user, tasks, activity])
}

/**
 * The working scope for dashboards: ACTIVE visible projects, narrowed by the
 * project switcher, plus the tasks inside them. Archived projects are excluded
 * so they never count towards "active" numbers.
 */
export function useScope() {
  const user = useCurrentUser()
  const visible = useActiveProjects()
  const activeId = useUiStore((s) => s.activeProjectId)
  const allTasks = useTasksStore((s) => s.tasks)
  const timeLogs = useTasksStore((s) => s.timeLogs)
  const activity = useTasksStore((s) => s.activity)

  return useMemo(() => {
    const activeProject = visible.find((p) => p.id === activeId) ?? null
    const projects = activeProject ? [activeProject] : visible
    const ids = new Set(projects.map((p) => p.id))
    const isClient = user?.role === ROLES.CLIENT
    const tasks = allTasks.filter((t) => ids.has(t.project_id) && (!isClient || t.is_visible_to_client))
    const taskIds = new Set(tasks.map((t) => t.id))
    const visibleKeys = new Set(tasks.map((t) => t.key))
    return {
      user,
      activeProject,
      projects,
      tasks,
      timeLogs: timeLogs.filter((l) => taskIds.has(l.task_id)),
      // Clients: the entry must be flagged client-safe AND refer to a client-visible task
      activity: activity.filter((a) => ids.has(a.project_id) && (!isClient || (a.visible_to_client && (!a.task_key || visibleKeys.has(a.task_key))))),
    }
  }, [user, visible, activeId, allTasks, timeLogs, activity])
}

export { ACTIONS }
