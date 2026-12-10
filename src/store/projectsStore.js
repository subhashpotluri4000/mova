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
import { can, ACTIONS, ROLES, ROLE_LABELS } from '../lib/permissions'
import { loadSavedProjects, saveProjects } from '../lib/demoStorage'
import { isEligibleMember, uniqueSlug, makeKey, nextColor, validateProject, norm } from '../lib/projectRules'
import { dbCreateProject, dbUpdateProject, dbAddMember, dbRemoveMember, dbSetProjectLead, dbSetUserCompany, dbSetUserRole, dbRevokeUserAccess } from '../lib/realData'
import { useSessionStore } from './sessionStore'
import { useTasksStore } from './tasksStore'
import { useUiStore } from './uiStore'

// Two modes:
//  - source 'demo': pretend people + sample projects, kept in the browser. Actions answer straight away.
//  - source 'real': projects + members live in the Supabase database. Actions are ASYNC (they wait for the
//    database) so callers must `await` them. The database re-checks every rule, so this file is never the
//    only guard.

const FORBIDDEN = { ok: false, error: 'You don’t have permission to manage projects.' }

const me = (state) => state.users.find((u) => u.id === useSessionStore.getState().userId) ?? null
const allowed = (state) => can(me(state)?.role, ACTIONS.PROVISION_PROJECTS)
const log = (project_id, text) =>
  useTasksStore.getState().addActivity({ project_id, actor_id: useSessionStore.getState().userId, text })
const nextMemberId = (members) => `m${Math.max(0, ...members.map((m) => Number(m.id.slice(1)) || 0)) + 1}`

// Saved copy wins; otherwise the original mock data. Invalid saved data is discarded.
const saved = loadSavedProjects(USERS, isEligibleMember)

export const useProjectsStore = create((set, get) => ({
  source: 'demo',
  users: USERS,
  projects: saved?.projects ?? PROJECTS,
  members: saved?.members ?? PROJECT_MEMBERS,

  // ── Switching between real and demo data ────────────────────
  /** Called after a real sign-in: replace everything with what the database let this person see. */
  loadReal: ({ users, projects, members }) => set({ source: 'real', users, projects, members }),
  /** Admin (real mode): set a person's company in the database, then update the list on screen. */
  setUserCompany: async (userId, company) => {
    const s = get()
    if (s.source !== 'real') return { ok: false, error: 'Company can only be set for real accounts.' }
    if (me(s)?.role !== ROLES.ADMIN) return { ok: false, error: 'Only admins can set a company.' }
    const res = await dbSetUserCompany(userId, company)
    if (!res.ok) return res
    const value = (company ?? '').trim() || undefined
    set((st) => ({ users: st.users.map((u) => (u.id === userId ? { ...u, company: value } : u)) }))
    return { ok: true }
  },
  /** Admin (real mode): change a person's role. The database re-checks everything (admin only, never your own, never a client who is on projects). */
  setUserRole: async (userId, role) => {
    const s = get()
    if (s.source !== 'real') return { ok: false, error: 'Roles can only be changed for real accounts.' }
    if (me(s)?.role !== ROLES.ADMIN) return { ok: false, error: 'Only admins can change roles.' }
    const res = await dbSetUserRole(userId, role)
    if (!res.ok) return res
    const old = s.users.find((u) => u.id === userId)
    if (old) {
      const updated = { ...old, role, title: old.title === ROLE_LABELS[old.role] ? ROLE_LABELS[role] : old.title }
      const i = USERS.findIndex((x) => x.id === userId) // the shared list other screens read from
      if (i >= 0) USERS[i] = updated
      set((st) => ({ users: st.users.map((u) => (u.id === userId ? updated : u)) }))
    }
    return { ok: true }
  },
  /** Admin (real mode): remove a person's access completely. They stay able to log in, but are back to "waiting for access". */
  revokeUserAccess: async (userId) => {
    const s = get()
    if (s.source !== 'real') return { ok: false, error: 'Access can only be removed for real accounts.' }
    if (me(s)?.role !== ROLES.ADMIN) return { ok: false, error: 'Only admins can remove access.' }
    const res = await dbRevokeUserAccess(userId)
    if (!res.ok) return res
    const old = s.users.find((u) => u.id === userId)
    if (old) {
      const updated = { ...old, role: ROLES.CLIENT, company: undefined, title: old.title === ROLE_LABELS[old.role] ? ROLE_LABELS[ROLES.CLIENT] : old.title }
      const i = USERS.findIndex((x) => x.id === userId)
      if (i >= 0) USERS[i] = updated
      set((st) => ({ users: st.users.map((u) => (u.id === userId ? updated : u)), members: st.members.filter((m) => m.user_id !== userId) }))
    }
    return { ok: true }
  },
  /** Called on sign-out: back to the demo people and the browser's saved sample projects. */
  resetToDemo: () => {
    const again = loadSavedProjects(USERS, isEligibleMember)
    set({ source: 'demo', users: [...USERS], projects: again?.projects ?? PROJECTS, members: again?.members ?? PROJECT_MEMBERS })
  },

  // ── Create ─────────────────────────────────────────────────
  createProject: (values) => {
    const s = get()
    if (!allowed(s)) return FORBIDDEN
    const errors = validateProject(values, { projects: s.projects })
    if (Object.keys(errors).length) return { ok: false, errors }

    const creator = me(s)

    if (s.source === 'real') {
      const draft = {
        name: values.name.trim(),
        slug: uniqueSlug(values.name, s.projects),
        key: makeKey(values.name, s.projects),
        type: values.type,
        status: values.status,
        client: values.type === 'CLIENT_WORK' ? values.client.trim() : null,
        color: nextColor(s.projects),
        description: values.description.trim(),
      }
      const ids = (values.memberIds ?? []).filter((id) => s.users.some((u) => u.id === id && isEligibleMember(u, draft)))
      return (async () => {
        const r = await dbCreateProject(draft, ids)
        if (!r.ok) return r
        set((cur) => ({ projects: [r.project, ...cur.projects], members: [...cur.members, ...r.members] }))
        log(r.project.id, `created the project with ${r.members.length} member${r.members.length === 1 ? '' : 's'}`)
        return { ok: true, project: r.project }
      })()
    }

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

    if (s.source === 'real') {
      const patchRow = { name: next.name.trim(), description: next.description.trim(), client: next.client ? next.client.trim() : null }
      return (async () => {
        const r = await dbUpdateProject(id, patchRow)
        if (!r.ok) return { ok: false, error: r.error, errors: { _form: r.error } }
        set((cur) => ({ projects: cur.projects.map((p) => (p.id === id ? r.project : p)) }))
        log(id, 'updated the project details')
        return { ok: true }
      })()
    }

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
    const apply = () => {
      set((cur) => ({ projects: cur.projects.map((p) => (p.id === id ? { ...p, status } : p)) }))
      // An archived project can't stay selected in the project switcher
      if (status === 'ARCHIVED' && useUiStore.getState().activeProjectId === id) useUiStore.getState().setActiveProject('all')
      log(id, status === 'ARCHIVED' ? 'archived the project' : 'restored the project')
      return { ok: true }
    }
    if (s.source === 'real') {
      return (async () => {
        const r = await dbUpdateProject(id, { status })
        return r.ok ? apply() : { ok: false, error: r.error }
      })()
    }
    return apply()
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
    if (s.source === 'real') {
      return (async () => {
        const r = await dbAddMember(projectId, userId)
        if (!r.ok) return r
        set((cur) => ({ members: [...cur.members, r.member] }))
        log(projectId, `added ${user.name} to the team`)
        return { ok: true, user }
      })()
    }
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
    const apply = () => {
      set((cur) => ({ members: cur.members.filter((m) => !(m.project_id === projectId && m.user_id === userId)) })) // lead label goes with the membership
      log(projectId, `removed ${user?.name ?? 'a member'} from the team`)
      return { ok: true, user }
    }
    if (s.source === 'real') {
      return (async () => {
        const r = await dbRemoveMember(projectId, userId)
        return r.ok ? apply() : r
      })()
    }
    return apply()
  },

  /** Project Lead is a display label only — it grants no permissions. One per project. */
  setProjectLead: (projectId, userId) => {
    const s = get()
    if (!allowed(s)) return FORBIDDEN
    const user = s.users.find((u) => u.id === userId)
    if (userId && user?.role === ROLES.CLIENT) return { ok: false, error: 'A client can’t be the Project Lead.' }
    if (s.projects.find((p) => p.id === projectId)?.status === 'ARCHIVED') return { ok: false, error: 'Restore the project before changing its members.' }
    const apply = () => {
      set((cur) => ({ members: cur.members.map((m) => (m.project_id === projectId ? { ...m, is_project_lead: !!userId && m.user_id === userId } : m)) }))
      log(projectId, userId ? `set ${user.name} as Project Lead` : 'cleared the Project Lead label')
      return { ok: true }
    }
    if (s.source === 'real') {
      return (async () => {
        const r = await dbSetProjectLead(projectId, userId)
        return r.ok ? apply() : r
      })()
    }
    return apply()
  },
}))

// Keep the browser's saved copy in step with every change. DEMO DATA ONLY: real projects live in the
// database and must never be written into the demo copy.
useProjectsStore.subscribe((s, prev) => {
  if (s.source === 'demo' && prev.source === 'demo' && (s.projects !== prev.projects || s.members !== prev.members)) saveProjects(s.projects, s.members)
})
