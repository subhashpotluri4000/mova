// Users, projects and memberships (Module A).
//
// EVERY mutating action re-checks the central permission matrix
// (`can(role, PROVISION_PROJECTS)`), so even if a button were rendered by mistake
// a Developer or Client still could not change anything. This mirrors what the
// backend's RBAC middleware will do later. Actions return `{ ok, ... }` instead of
// throwing, so forms can show friendly errors.
import { create } from 'zustand'
import { USERS } from '../mock/users'
import { PROJECTS, PROJECT_MEMBERS } from '../mock/projects'
import { can, ACTIONS, ROLES } from '../lib/permissions'
import { loadSavedProjects, saveProjects } from '../lib/demoStorage'
import { isEligibleMember, uniqueSlug, makeKey, nextColor, validateProject, norm } from '../lib/projectRules'
import { useSessionStore } from './sessionStore'
import { useTasksStore } from './tasksStore'
import { useUiStore } from './uiStore'

const FORBIDDEN = { ok: false, error: 'You don’t have permission to manage projects.' }

const me = (state) => state.users.find((u) => u.id === useSessionStore.getState().userId) ?? null
const allowed = (state) => can(me(state)?.role, ACTIONS.PROVISION_PROJECTS)
const log = (project_id, text) =>
  useTasksStore.getState().addActivity({ project_id, actor_id: useSessionStore.getState().userId, text })
const nextMemberId = (members) => `m${Math.max(0, ...members.map((m) => Number(m.id.slice(1)) || 0)) + 1}`

// Saved copy wins; otherwise the original mock data. Invalid saved data is discarded.
const saved = loadSavedProjects(USERS, isEligibleMember)

export const useProjectsStore = create((set, get) => ({
  users: USERS,
  projects: saved?.projects ?? PROJECTS,
  members: saved?.members ?? PROJECT_MEMBERS,

  // ── Create ─────────────────────────────────────────────────
  createProject: (values) => {
    const s = get()
    if (!allowed(s)) return FORBIDDEN
    const errors = validateProject(values, { projects: s.projects })
    if (Object.keys(errors).length) return { ok: false, errors }

    const creator = me(s)
    const project = {
      id: `p${Math.max(0, ...s.projects.map((p) => Number(p.id.slice(1)) || 0)) + 1}`,
      name: values.name.trim(),
      slug: uniqueSlug(values.name, s.projects),
      key: makeKey(values.name, s.projects),
      type: values.type,
      status: values.status,
      client: values.type === 'CLIENT_WORK' ? values.client.trim() : null,
      color: nextColor(s.projects),
      description: values.description.trim(),
      created_at: new Date().toISOString(),
    }

    // Creator is always a member; chosen members must pass the isolation rule.
    const ids = new Set([creator.id, ...(values.memberIds ?? [])])
    const people = s.users.filter((u) => ids.has(u.id) && isEligibleMember(u, project))
    let members = [...s.members]
    for (const u of people) {
      members = [...members, { id: nextMemberId(members), project_id: project.id, user_id: u.id, role_override: null, joined_at: new Date().toISOString(), is_project_lead: false }]
    }
    set({ projects: [project, ...s.projects], members })
    log(project.id, `created the project with ${people.length} member${people.length === 1 ? '' : 's'}`)
    return { ok: true, project }
  },

  // ── Edit details (type is fixed after creation) ─────────────
  updateProject: (id, patch) => {
    const s = get()
    if (!allowed(s)) return FORBIDDEN
    const project = s.projects.find((p) => p.id === id)
    if (!project) return { ok: false, error: 'Project not found.' }

    const next = { ...project, name: patch.name ?? project.name, description: patch.description ?? project.description, client: project.type === 'CLIENT_WORK' ? (patch.client ?? project.client) : null }
    const errors = validateProject({ ...next, status: project.status }, { projects: s.projects, editingId: id })
    // Changing the client would strand existing client members from the old company.
    if (project.type === 'CLIENT_WORK' && norm(next.client) !== norm(project.client)) {
      const stranded = s.members.some((m) => m.project_id === id && s.users.find((u) => u.id === m.user_id)?.role === ROLES.CLIENT)
      if (stranded) errors.client = 'Remove this project’s client members before changing the client.'
    }
    if (Object.keys(errors).length) return { ok: false, errors }

    set({ projects: s.projects.map((p) => (p.id === id ? { ...next, name: next.name.trim(), description: next.description.trim(), client: next.client ? next.client.trim() : null } : p)) })
    log(id, 'updated the project details')
    return { ok: true }
  },

  // ── Status: ACTIVE ⇄ ARCHIVED (the two statuses in the spec) ──
  setProjectStatus: (id, status) => {
    const s = get()
    if (!allowed(s)) return FORBIDDEN
    const project = s.projects.find((p) => p.id === id)
    if (!project) return { ok: false, error: 'Project not found.' }
    if (project.status === status) return { ok: true }
    set({ projects: s.projects.map((p) => (p.id === id ? { ...p, status } : p)) })
    // An archived project can't stay selected in the project switcher
    if (status === 'ARCHIVED' && useUiStore.getState().activeProjectId === id) useUiStore.getState().setActiveProject('all')
    log(id, status === 'ARCHIVED' ? 'archived the project' : 'restored the project')
    return { ok: true }
  },

  // ── Member allocation ───────────────────────────────────────
  addMember: (projectId, userId) => {
    const s = get()
    if (!allowed(s)) return FORBIDDEN
    const project = s.projects.find((p) => p.id === projectId)
    const user = s.users.find((u) => u.id === userId)
    if (!project || !user) return { ok: false, error: 'Project or person not found.' }
    if (project.status === 'ARCHIVED') return { ok: false, error: 'Restore the project before changing its members.' }
    if (s.members.some((m) => m.project_id === projectId && m.user_id === userId)) return { ok: false, error: `${user.name} is already a member.` }
    if (!isEligibleMember(user, project)) return { ok: false, error: `${user.name} can’t be added to this project (project isolation).` }
    set({ members: [...s.members, { id: nextMemberId(s.members), project_id: projectId, user_id: userId, role_override: null, joined_at: new Date().toISOString(), is_project_lead: false }] })
    log(projectId, `added ${user.name} to the team`)
    return { ok: true, user }
  },

  removeMember: (projectId, userId) => {
    const s = get()
    if (!allowed(s)) return FORBIDDEN
    const project = s.projects.find((p) => p.id === projectId)
    if (project?.status === 'ARCHIVED') return { ok: false, error: 'Restore the project before changing its members.' }
    const user = s.users.find((u) => u.id === userId)
    set({ members: s.members.filter((m) => !(m.project_id === projectId && m.user_id === userId)) }) // lead label goes with the membership
    log(projectId, `removed ${user?.name ?? 'a member'} from the team`)
    return { ok: true, user }
  },

  /** Project Lead is a display label only — it grants no permissions. One per project. */
  setProjectLead: (projectId, userId) => {
    const s = get()
    if (!allowed(s)) return FORBIDDEN
    const user = s.users.find((u) => u.id === userId)
    if (userId && user?.role === ROLES.CLIENT) return { ok: false, error: 'A client can’t be the Project Lead.' }
    if (s.projects.find((p) => p.id === projectId)?.status === 'ARCHIVED') return { ok: false, error: 'Restore the project before changing its members.' }
    set({ members: s.members.map((m) => (m.project_id === projectId ? { ...m, is_project_lead: !!userId && m.user_id === userId } : m)) })
    log(projectId, userId ? `set ${user.name} as Project Lead` : 'cleared the Project Lead label')
    return { ok: true }
  },
}))

// Keep the saved copy in step with every change (projects + members only).
useProjectsStore.subscribe((s, prev) => {
  if (s.projects !== prev.projects || s.members !== prev.members) saveProjects(s.projects, s.members)
})
