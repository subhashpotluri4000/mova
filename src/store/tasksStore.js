// Tasks, sprints, time logs and activity (Module B).
//
// Like the projects store, EVERY mutating action re-checks the central permission matrix and
// project access, and returns `{ ok, ... }` instead of throwing. Clients hold none of the
// MANAGE_TASKS / DRAG_TASKS / LOG_TIME permissions, so they are refused here even if a button
// were rendered by mistake. Archived projects are read-only.
import { create } from 'zustand'
import { TASKS, SPRINTS, TIME_LOGS } from '../mock/tasks'
import { ACTIVITY } from '../mock/activity'
import { USERS } from '../mock/users'
import { PROJECTS } from '../mock/projects'
import { loadSavedActivity, saveActivity, loadSavedProjects, loadSavedWork, saveWork } from '../lib/demoStorage'
import { isEligibleMember } from '../lib/projectRules'
import { can, ACTIONS, getVisibleProjects } from '../lib/permissions'
import { validateTask, validateSprint, validateTimeLog, eligibleAssignees, projectHasClient, nextKeyNumber, nextId, formatDuration, statusLabel, priorityLabel, tagLabel } from '../lib/taskRules'
import { useSessionStore } from './sessionStore'
import { useProjectsStore } from './projectsStore'
import { useNotificationsStore } from './notificationsStore'
import { canDecide, validateFeedback, UPDATE_MAX } from '../lib/clientPortal'
import { dbCreateTask, dbUpdateTask, dbDeleteTask, dbInsertActivity, dbCreateSprint, dbUpdateSprint, dbLogTime, dbDeleteTimeLog, dbClientDecide, dbFetchWork } from '../lib/realData'

// Two modes (same idea as the projects store):
//  - source 'demo': sample tasks kept in the browser; actions answer straight away.
//  - source 'real': tasks + history live in the Supabase database. Task actions are ASYNC (callers must
//    `await` them). The database re-checks every rule, so this file is never the only guard.
// Sprints and time logs are still demo-only; they move to the database in the next pieces of Phase 3.

// Unique even after a reload (a plain counter would restart at 0 and collide with saved ids)
const newId = () => `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

const NO_PERMISSION = { ok: false, error: 'You don’t have permission to do that.' }
// Same answer for "doesn't exist" and "you may not see it", so a client can't probe for hidden tasks.
const NOT_FOUND = { ok: false, error: 'We couldn’t find that deliverable.' }
const MILESTONES = [25, 50, 75, 100]

/** Who is acting, and may they touch this project at all? */
function actor(action, projectId) {
  const ps = useProjectsStore.getState()
  const user = ps.users.find((u) => u.id === useSessionStore.getState().userId)
  if (!user || !can(user.role, action)) return { error: NO_PERMISSION }
  const project = ps.projects.find((p) => p.id === projectId)
  if (!project) return { error: { ok: false, error: 'Project not found.' } }
  if (!getVisibleProjects(user, ps.projects, ps.members).some((p) => p.id === projectId)) return { error: { ok: false, error: 'This project is isolated from your account.' } }
  if (project.status === 'ARCHIVED') return { error: { ok: false, error: 'This project is archived and read-only. Restore it first.' } }
  return { user, project, ps }
}

// Saved copy wins when it is valid AND consistent with the (saved or default) projects.
const savedProjects = loadSavedProjects(USERS, isEligibleMember)
const savedWork = loadSavedWork({
  projectIds: new Set((savedProjects?.projects ?? PROJECTS).map((p) => p.id)),
  userIds: new Set(USERS.map((u) => u.id)),
})

export const useTasksStore = create((set, get) => {
  /** Activity helper. `client` = may a client see this entry? (only status moves on client-visible tasks) */
  const log = (project_id, text, task_key = null, client = false, extra = {}) =>
    get().addActivity({ project_id, actor_id: useSessionStore.getState().userId, text, task_key, visible_to_client: client, ...extra })

  /** Log "25% / 50% / 75% / 100% of deliverables approved" once per project when the client-visible work crosses it. */
  const checkMilestones = (projectId) => {
    const project = useProjectsStore.getState().projects.find((p) => p.id === projectId)
    if (!project || project.type !== 'CLIENT_WORK') return
    const vis = get().tasks.filter((t) => t.project_id === projectId && t.is_visible_to_client)
    if (!vis.length) return
    const pct = Math.round((vis.filter((t) => t.status === 'DONE').length / vis.length) * 100)
    MILESTONES.forEach((m) => {
      if (pct >= m && !get().activity.some((a) => a.kind === 'MILESTONE' && a.project_id === projectId && a.pct === m)) {
        log(projectId, `Milestone reached: ${m}% of deliverables approved.`, null, true, { kind: 'MILESTONE', pct: m })
      }
    })
  }

  /**
   * Save a changed task. Demo: apply it locally. Real: ask the database (`dbPatch` = only the columns that
   * changed) and store the row it gives back (the database sets updated_at / approved_at itself).
   * Returns `{ ok, task }`, or a Promise of it in real mode.
   */
  const commitTask = (id, saved, dbPatch) => {
    if (get().source !== 'real') {
      set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? saved : t)) }))
      return { ok: true, task: saved }
    }
    return dbUpdateTask(id, dbPatch).then((r) => {
      if (!r.ok) return r
      set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? r.task : t)) }))
      return { ok: true, task: r.task }
    })
  }
  /** Real client accounts: one safe database action does the checks, the saving and the history. */
  const clientDecideReal = (task, decision, note) =>
    dbClientDecide(task.id, decision, note).then((r) => {
      if (!r.ok) return r
      set((s) => {
        const have = new Set(s.activity.map((x) => x.id))
        const fresh = r.activity.filter((x) => !have.has(x.id))
        return { tasks: s.tasks.map((t) => (t.id === task.id ? r.task : t)), activity: [...fresh, ...s.activity].sort((x, y) => new Date(y.at) - new Date(x.at)) }
      })
      return { ok: true, task: r.task }
    })
  /** Run `next` on the result, whether `res` is a plain value (demo) or a Promise (real). */
  const then = (res, next) => (res instanceof Promise ? res.then(next) : next(res))

  return {
    source: 'demo',
    tasks: savedWork?.tasks ?? TASKS,
    sprints: savedWork?.sprints ?? SPRINTS,
    timeLogs: savedWork?.timeLogs ?? TIME_LOGS,
    counters: savedWork?.counters ?? {},
    activity: loadSavedActivity() ?? ACTIVITY,

    // ── Switching between real and demo data ────────────────
    /** After a real sign-in: replace everything with what the database let this person see. */
    /** Real mode: fetch tasks and history again, so boards follow changes other people make. */
    refreshWork: async () => {
      if (get().source !== 'real') return
      const r = await dbFetchWork()
      if (r.ok && get().source === 'real') set({ tasks: r.tasks, activity: r.activity })
    },
    loadReal: ({ tasks, activity, sprints, timeLogs }) => set({ source: 'real', tasks, activity, sprints: sprints ?? [], timeLogs: timeLogs ?? [], counters: {} }),
    /** On sign-out: back to the browser's saved sample data. */
    resetToDemo: () => {
      const sp = loadSavedProjects(USERS, isEligibleMember)
      const w = loadSavedWork({ projectIds: new Set((sp?.projects ?? PROJECTS).map((p) => p.id)), userIds: new Set(USERS.map((u) => u.id)) })
      set({ source: 'demo', tasks: w?.tasks ?? TASKS, sprints: w?.sprints ?? SPRINTS, timeLogs: w?.timeLogs ?? TIME_LOGS, counters: w?.counters ?? {}, activity: loadSavedActivity() ?? ACTIVITY })
    },

    /**
     * Prepend an entry to the activity feed. Internal by default (visible_to_client: false).
     * Real mode: also saved to the database (a Promise of `{ ok }` is returned; most callers ignore it).
     * If the database refuses the entry, it is taken out of the feed again.
     */
    addActivity: (entry) => {
      const real = get().source === 'real'
      const full = { id: real ? crypto.randomUUID() : newId(), at: new Date().toISOString(), task_key: null, visible_to_client: false, ...entry }
      set((s) => ({ activity: [full, ...s.activity] }))
      if (!real) return { ok: true }
      return dbInsertActivity(full).then((r) => {
        if (!r.ok) set((s) => ({ activity: s.activity.filter((a) => a.id !== full.id) }))
        return r
      })
    },

    // ── Tasks ───────────────────────────────────────────────
    createTask: (v) => {
      const s = get()
      const a = actor(ACTIONS.MANAGE_TASKS, v.project_id)
      if (a.error) return a.error
      const { project, user, ps } = a
      const assignees = eligibleAssignees(project, ps.members, ps.users)
      const errors = validateTask(v, { project, assignees })
      if ((v.client_description ?? '').length > 1000) errors.client_description = 'Keep the client-facing description under 1000 characters.'
      const sprint = v.sprint_id ? s.sprints.find((x) => x.id === v.sprint_id) : null
      if (v.sprint_id && (!sprint || sprint.project_id !== project.id || sprint.state === 'COMPLETED')) errors.sprint_id = 'Choose a sprint that belongs to this project and isn’t completed.'
      if (Object.keys(errors).length) return { ok: false, errors }

      if (s.source === 'real') {
        // The database hands out the task key (LUM-7) and sets the reporter and dates itself.
        const row = {
          project_id: project.id, title: v.title.trim(), description: (v.description ?? '').trim(), client_description: (v.client_description ?? '').trim(),
          status: v.status, priority: v.priority, tag: v.tag, is_visible_to_client: projectHasClient(project) ? !!v.is_visible_to_client : false,
          assignee_id: v.assignee_id || null, sprint_id: v.sprint_id || null, estimated_hours: v.estimated_hours ?? null, due_date: v.due_date || null,
        }
        return dbCreateTask(row).then((r) => {
          if (!r.ok) return r
          set((cur) => ({ tasks: [r.task, ...cur.tasks] }))
          log(project.id, `created this ${tagLabel(r.task.tag).toLowerCase()} in ${statusLabel(r.task.status)}`, r.task.key)
          if (r.task.status === 'DONE') checkMilestones(project.id)
          return { ok: true, task: r.task }
        })
      }

      const n = nextKeyNumber(project, s.tasks, s.counters)
      const now = new Date().toISOString()
      const task = {
        id: nextId('t', s.tasks), key: `${project.key}-${n}`, project_id: project.id, sprint_id: v.sprint_id || null,
        title: v.title.trim(), description: (v.description ?? '').trim(), client_description: (v.client_description ?? '').trim(), client_attachments: [], status: v.status, priority: v.priority, tag: v.tag,
        is_visible_to_client: projectHasClient(project) ? !!v.is_visible_to_client : false,
        reporter_id: user.id, assignee_id: v.assignee_id || null, estimated_hours: v.estimated_hours ?? null,
        due_date: v.due_date || null, created_at: now, updated_at: now,
        approved_at: v.status === 'DONE' ? now : null, pr_url: null,
      }
      set({ tasks: [task, ...s.tasks], counters: { ...s.counters, [project.id]: n } })
      log(project.id, `created this ${tagLabel(task.tag).toLowerCase()} in ${statusLabel(task.status)}`, task.key)
      if (task.status === 'DONE') checkMilestones(project.id)
      return { ok: true, task }
    },

    updateTask: (id, patch) => {
      const s = get()
      const task = s.tasks.find((t) => t.id === id)
      if (!task) return { ok: false, error: 'Task not found.' }
      const a = actor(ACTIONS.MANAGE_TASKS, task.project_id)
      if (a.error) return a.error
      const { project, ps } = a
      const next = { ...task, ...patch, project_id: task.project_id }
      if (!projectHasClient(project)) next.is_visible_to_client = false
      const assignees = eligibleAssignees(project, ps.members, ps.users)
      const errors = validateTask(next, { project, assignees, existing: task })
      if ((next.client_description ?? '').length > 1000) errors.client_description = 'Keep the client-facing description under 1000 characters.'
      if (patch.sprint_id !== undefined && next.sprint_id && next.sprint_id !== task.sprint_id) {
        const sprint = s.sprints.find((x) => x.id === next.sprint_id)
        if (!sprint || sprint.project_id !== project.id || sprint.state === 'COMPLETED') errors.sprint_id = 'Choose a sprint that belongs to this project and isn’t completed.'
      }
      if (Object.keys(errors).length) return { ok: false, errors }

      const now = new Date().toISOString()
      const saved = {
        ...next, title: next.title.trim(), description: (next.description ?? '').trim(), client_description: (next.client_description ?? '').trim(), updated_at: now,
        assignee_id: next.assignee_id || null, sprint_id: next.sprint_id || null, due_date: next.due_date || null,
        approved_at: next.status === 'DONE' ? (task.status === 'DONE' ? task.approved_at : now) : null,
      }
      // Only the columns the person can edit; the database owns key, project, dates and approved_at.
      const dbPatch = {
        title: saved.title, description: saved.description, client_description: saved.client_description, status: saved.status, priority: saved.priority, tag: saved.tag,
        is_visible_to_client: saved.is_visible_to_client, assignee_id: saved.assignee_id, sprint_id: saved.sprint_id, estimated_hours: saved.estimated_hours ?? null, due_date: saved.due_date,
      }

      // One history line per thing that changed
      const userName = (uid) => ps.users.find((u) => u.id === uid)?.name ?? 'Unassigned'
      const sprintName = (sid) => s.sprints.find((x) => x.id === sid)?.name ?? 'no sprint'
      const entries = []
      if (saved.status !== task.status) entries.push([`moved to ${statusLabel(saved.status)}`, task.is_visible_to_client && projectHasClient(project), { to: saved.status }])
      if (saved.title !== task.title) entries.push([`renamed the task to “${saved.title}”`])
      if (saved.assignee_id !== task.assignee_id) entries.push([saved.assignee_id ? `assigned to ${userName(saved.assignee_id)}` : 'unassigned'])
      if (saved.priority !== task.priority) entries.push([`changed priority ${priorityLabel(task.priority)} → ${priorityLabel(saved.priority)}`])
      if (saved.tag !== task.tag) entries.push([`changed type ${tagLabel(task.tag)} → ${tagLabel(saved.tag)}`])
      if ((saved.due_date ?? null) !== (task.due_date ?? null)) entries.push([saved.due_date ? `set the due date to ${saved.due_date}` : 'cleared the due date'])
      if (saved.is_visible_to_client !== task.is_visible_to_client) entries.push([saved.is_visible_to_client ? 'made this visible to the client' : 'hid this from the client'])
      if ((saved.sprint_id ?? null) !== (task.sprint_id ?? null)) entries.push([saved.sprint_id ? `moved into ${sprintName(saved.sprint_id)}` : 'removed from its sprint'])
      if (saved.description !== (task.description ?? '')) entries.push(['edited the description'])
      if ((saved.client_description ?? '') !== (task.client_description ?? '')) entries.push(['edited the client-facing description'])

      return then(commitTask(id, saved, dbPatch), (res) => {
        if (!res.ok) return res
        entries.forEach(([text, client, extra]) => log(project.id, text, task.key, !!client, extra))
        if (saved.status !== task.status || saved.is_visible_to_client !== task.is_visible_to_client) checkMilestones(project.id)
        return { ok: true, task: res.task, changed: entries.length }
      })
    },

    /** Status change from drag-and-drop or the Move menu (DRAG_TASKS). */
    moveTask: (id, status) => {
      const s = get()
      const task = s.tasks.find((t) => t.id === id)
      if (!task) return { ok: false, error: 'Task not found.' }
      const a = actor(ACTIONS.DRAG_TASKS, task.project_id)
      if (a.error) return a.error
      if (!['BACKLOG', 'IN_PROGRESS', 'CODE_REVIEW', 'UAT', 'DONE'].includes(status)) return { ok: false, error: 'Unknown status.' }
      if (task.status === status) return { ok: true, unchanged: true }
      const now = new Date().toISOString()
      const moved = { ...task, status, updated_at: now, approved_at: status === 'DONE' ? now : null }
      return then(commitTask(id, moved, { status }), (res) => {
        if (!res.ok) return res
        log(task.project_id, `moved from ${statusLabel(task.status)} to ${statusLabel(status)}`, task.key, task.is_visible_to_client && projectHasClient(a.project), { to: status })
        checkMilestones(task.project_id)
        return { ok: true, from: task.status, to: status }
      })
    },

    deleteTask: (id) => {
      const s = get()
      const task = s.tasks.find((t) => t.id === id)
      if (!task) return { ok: false, error: 'Task not found.' }
      const a = actor(ACTIONS.MANAGE_TASKS, task.project_id)
      if (a.error) return a.error
      const remove = () => {
        set((cur) => ({ tasks: cur.tasks.filter((t) => t.id !== id), timeLogs: cur.timeLogs.filter((l) => l.task_id !== id) }))
        log(task.project_id, `deleted “${task.title}”`, task.key)
        return { ok: true, task }
      }
      if (s.source === 'real') return dbDeleteTask(id).then((r) => (r.ok ? remove() : r))
      return remove()
    },

    // ── Client Portal decisions (Module C) ───────────────────
    /**
     * The client approves a deliverable that is waiting in UAT → internal status DONE.
     * Re-checked here, not just in the UI: the permission, project isolation, visibility and UAT state.
     */
    approveTask: (id) => {
      const s = get()
      const task = s.tasks.find((t) => t.id === id)
      if (!task) return NOT_FOUND
      const a = actor(ACTIONS.SUBMIT_UAT_DECISION, task.project_id)
      if (a.error) return a.user?.role === 'CLIENT' || /isolated/.test(a.error.error) ? NOT_FOUND : a.error
      if (a.user.role === 'CLIENT' && !task.is_visible_to_client) return NOT_FOUND
      if (!canDecide(task, a.project)) return { ok: false, error: 'This deliverable isn’t ready for review, so it can’t be approved.' }
      if (s.source === 'real' && a.user.role === 'CLIENT') return clientDecideReal(task, 'APPROVE', null)
      const now = new Date().toISOString()
      const saved = { ...task, status: 'DONE', approved_at: now, updated_at: now }
      return then(commitTask(id, saved, { status: 'DONE' }), (res) => {
        // Real client accounts can't write to tasks yet; Phase 4 adds a safe approve action for them.
        if (!res.ok) return res.error === NO_PERMISSION.error ? { ok: false, error: 'Approving for real client accounts arrives in Phase 4.' } : res
        const byClient = a.user.role === 'CLIENT'
        log(task.project_id, byClient ? 'approved this deliverable' : 'approved this deliverable on behalf of the client', task.key, true, { kind: 'APPROVED', to: 'DONE' })
        checkMilestones(task.project_id)
        useNotificationsStore.getState().add({ type: 'APPROVAL', title: 'Approved by client', body: `${task.key} “${task.title}” was approved and moved to Done.`, audience: ['ADMIN', 'DEV'], project_id: task.project_id })
        return { ok: true, task: res.task }
      })
    },

    /** The client asks for changes: feedback is mandatory, the task goes back to IN_PROGRESS and the note is kept in its history. */
    requestChanges: (id, feedback) => {
      const s = get()
      const task = s.tasks.find((t) => t.id === id)
      if (!task) return NOT_FOUND
      const a = actor(ACTIONS.SUBMIT_UAT_DECISION, task.project_id)
      if (a.error) return a.user?.role === 'CLIENT' || /isolated/.test(a.error.error) ? NOT_FOUND : a.error
      if (a.user.role === 'CLIENT' && !task.is_visible_to_client) return NOT_FOUND
      if (!canDecide(task, a.project)) return { ok: false, error: 'This deliverable isn’t ready for review, so changes can’t be requested.' }
      const err = validateFeedback(feedback)
      if (err) return { ok: false, errors: { feedback: err } }
      const note = feedback.trim()
      if (s.source === 'real' && a.user.role === 'CLIENT') return clientDecideReal(task, 'CHANGES', note)
      const now = new Date().toISOString()
      const saved = { ...task, status: 'IN_PROGRESS', approved_at: null, updated_at: now }
      return then(commitTask(id, saved, { status: 'IN_PROGRESS' }), (res) => {
        if (!res.ok) return res.error === NO_PERMISSION.error ? { ok: false, error: 'Requesting changes for real client accounts arrives in Phase 4.' } : res
        log(task.project_id, 'requested changes', task.key, true, { kind: 'CHANGES_REQUESTED', to: 'IN_PROGRESS', detail: note })
        useNotificationsStore.getState().add({ type: 'UAT', title: 'Client requested changes', body: `${task.key} “${task.title}”: ${note.length > 90 ? `${note.slice(0, 90)}…` : note}`, audience: ['ADMIN', 'DEV'], project_id: task.project_id })
        return { ok: true, task: res.task }
      })
    },

    /** A short client-visible update from the team (shown in the client's activity feed). */
    postProjectUpdate: (projectId, text) => {
      const a = actor(ACTIONS.MANAGE_TASKS, projectId)
      if (a.error) return a.error
      if (a.project.type !== 'CLIENT_WORK') return { ok: false, error: 'Only client projects have client updates.' }
      const t = (text ?? '').trim()
      if (t.length < 3) return { ok: false, errors: { text: 'Write a short update (at least 3 characters).' } }
      if (t.length > UPDATE_MAX) return { ok: false, errors: { text: `Keep the update under ${UPDATE_MAX} characters.` } }
      return then(log(projectId, t, null, true, { kind: 'UPDATE' }), (r) => (r.ok ? { ok: true } : r))
    },

    // ── Sprints ─────────────────────────────────────────────
    createSprint: (v) => {
      const s = get()
      const a = actor(ACTIONS.MANAGE_TASKS, v.project_id)
      if (a.error) return a.error
      const errors = validateSprint(v, { project: a.project, sprints: s.sprints })
      if (Object.keys(errors).length) return { ok: false, errors }
      const row = { project_id: a.project.id, name: v.name.trim(), goal: (v.goal ?? '').trim(), starts_at: v.starts_at, ends_at: v.ends_at, state: v.state }
      if (s.source === 'real') {
        return dbCreateSprint(row).then((r) => {
          if (!r.ok) return r
          set((cur) => ({ sprints: [...cur.sprints, r.sprint] }))
          return then(log(a.project.id, `created sprint “${r.sprint.name}”`), () => ({ ok: true, sprint: r.sprint }))
        })
      }
      const sprint = { id: nextId('s', s.sprints), ...row }
      set({ sprints: [...s.sprints, sprint] })
      log(a.project.id, `created sprint “${sprint.name}”`)
      return { ok: true, sprint }
    },

    updateSprint: (id, patch) => {
      const s = get()
      const sprint = s.sprints.find((x) => x.id === id)
      if (!sprint) return { ok: false, error: 'Sprint not found.' }
      const a = actor(ACTIONS.MANAGE_TASKS, sprint.project_id)
      if (a.error) return a.error
      const next = { ...sprint, ...patch, project_id: sprint.project_id }
      const errors = validateSprint(next, { project: a.project, sprints: s.sprints, editingId: id })
      if (Object.keys(errors).length) return { ok: false, errors }
      const saved = { ...next, name: next.name.trim(), goal: (next.goal ?? '').trim() }
      const verb = { ACTIVE: 'started', COMPLETED: 'completed', PLANNED: 'set to Planned:' }[saved.state]
      const text = saved.state !== sprint.state ? `${verb} sprint “${saved.name}”` : `updated sprint “${saved.name}”`
      if (s.source === 'real') {
        const dbPatch = { name: saved.name, goal: saved.goal, starts_at: saved.starts_at, ends_at: saved.ends_at, state: saved.state }
        return dbUpdateSprint(id, dbPatch).then((r) => {
          if (!r.ok) return r
          set((cur) => ({ sprints: cur.sprints.map((x) => (x.id === id ? r.sprint : x)) }))
          return then(log(a.project.id, text), () => ({ ok: true, sprint: r.sprint }))
        })
      }
      set({ sprints: s.sprints.map((x) => (x.id === id ? saved : x)) })
      log(a.project.id, text)
      return { ok: true, sprint: saved }
    },

    // ── Time logging (no billing — hours only) ───────────────
    logTime: (v) => {
      const s = get()
      const task = s.tasks.find((t) => t.id === v.task_id)
      if (!task) return { ok: false, errors: { ...validateTimeLog(v).errors, task_id: 'Choose a task.' } } // show every problem at once
      const a = actor(ACTIONS.LOG_TIME, task.project_id)
      if (a.error) return a.error
      const { errors, hours } = validateTimeLog(v)
      if (Object.keys(errors).length) return { ok: false, errors }
      if (s.source === 'real') {
        // The database records who logged it and when.
        return dbLogTime({ task_id: task.id, hours_spent: hours, is_billable: !!v.is_billable, description: v.description.trim() }).then((r) => {
          if (!r.ok) return r
          set((cur) => ({ timeLogs: [r.entry, ...cur.timeLogs] }))
          return then(log(task.project_id, `logged ${formatDuration(hours)} on`, task.key), () => ({ ok: true, entry: r.entry }))
        })
      }
      const entry = { id: nextId('l', s.timeLogs), task_id: task.id, user_id: a.user.id, hours_spent: hours, is_billable: !!v.is_billable, description: v.description.trim(), logged_at: new Date().toISOString() }
      set({ timeLogs: [entry, ...s.timeLogs] })
      log(task.project_id, `logged ${formatDuration(hours)} on`, task.key)
      return { ok: true, entry }
    },

    removeTimeLog: (id) => {
      const s = get()
      const entry = s.timeLogs.find((l) => l.id === id)
      const task = entry && s.tasks.find((t) => t.id === entry.task_id)
      if (!entry || !task) return { ok: false, error: 'Time entry not found.' }
      const a = actor(ACTIONS.LOG_TIME, task.project_id)
      if (a.error) return a.error
      if (entry.user_id !== a.user.id && a.user.role !== 'ADMIN') return { ok: false, error: 'You can only remove your own time entries.' }
      if (s.source === 'real') {
        return dbDeleteTimeLog(id).then((r) => {
          if (!r.ok) return r
          set((cur) => ({ timeLogs: cur.timeLogs.filter((l) => l.id !== id) }))
          return then(log(task.project_id, `removed a ${formatDuration(entry.hours_spent)} time entry from`, task.key), () => ({ ok: true }))
        })
      }
      set({ timeLogs: s.timeLogs.filter((l) => l.id !== id) })
      log(task.project_id, `removed a ${formatDuration(entry.hours_spent)} time entry from`, task.key)
      return { ok: true }
    },
  }
})

// Keep the browser's saved copy in step. DEMO DATA ONLY: real tasks live in the database and must never be
// written into the demo copy.
useTasksStore.subscribe((s, prev) => {
  if (s.source !== 'demo' || prev.source !== 'demo') return
  if (s.activity !== prev.activity) saveActivity(s.activity)
  if (s.tasks !== prev.tasks || s.sprints !== prev.sprints || s.timeLogs !== prev.timeLogs || s.counters !== prev.counters) saveWork(s)
})
