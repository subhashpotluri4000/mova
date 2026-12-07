// Talks to the REAL database (Supabase) for projects and project members.
// Pure helpers: they only fetch / save and return { ok, ... }. They never touch the stores.
// The database's security rules decide what each person may see or change; these calls just ask.
import { supabase } from './supabase'

/** Turn a database error into a sentence a person can read. */
export function friendlyDbError(error) {
  if (!error) return 'Something went wrong. Please try again.'
  if (error.code === '23505') return 'A project with this name or key already exists.'
  if (error.code === '42501' || error.code === 'PGRST116') return 'You don’t have permission to do that.'
  if (error.code === '23514') return 'One of the values isn’t allowed. Please check the form and try again.'
  return error.message || 'Something went wrong. Please try again.'
}

const done = (error, extra = {}) => (error ? { ok: false, error: friendlyDbError(error) } : { ok: true, ...extra })

/** Everything the signed-in person is allowed to see (the database filters it for them). */
export async function fetchWorkspace() {
  const [pr, pj, mb, tk, ac, ms, sp, tl] = await Promise.all([
    supabase.from('profiles').select('*'),
    supabase.from('projects').select('*').order('created_at', { ascending: false }),
    supabase.from('project_members').select('*'),
    supabase.from('tasks').select('*').order('created_at', { ascending: false }),
    supabase.from('activity').select('*').order('at', { ascending: false }).limit(400),
    // Milestone entries are always loaded so an old one can never be logged twice.
    supabase.from('activity').select('*').eq('kind', 'MILESTONE'),
    supabase.from('sprints').select('*').order('starts_at', { ascending: true }),
    supabase.from('time_logs').select('*').order('logged_at', { ascending: false }),
  ])
  const error = pr.error || pj.error || mb.error || tk.error || ac.error || ms.error || sp.error || tl.error
  if (error) return done(error)
  const seen = new Set()
  const activity = [...ac.data, ...ms.data]
    .filter((a) => !seen.has(a.id) && seen.add(a.id))
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .map(fromActivityRow)
  return { ok: true, profiles: pr.data, projects: pj.data, members: mb.data, tasks: tk.data, activity, sprints: sp.data, timeLogs: tl.data.map(fromLogRow) }
}

// The app calls the "moved to" field `to`; the database column is `to_status`.
const fromActivityRow = ({ to_status, ...rest }) => ({ ...rest, to: to_status ?? undefined })
const toActivityRow = (e) => ({
  id: e.id, project_id: e.project_id, actor_id: e.actor_id, text: e.text, task_key: e.task_key ?? null,
  visible_to_client: !!e.visible_to_client, kind: e.kind ?? null, pct: e.pct ?? null, to_status: e.to ?? null, detail: e.detail ?? null, at: e.at,
})

// The database stores hours as a decimal; make sure the app always gets a plain number.
const fromLogRow = (l) => ({ ...l, hours_spent: Number(l.hours_spent) })

export async function dbLogTime(row) {
  const { data, error } = await supabase.from('time_logs').insert(row).select().single()
  return done(error, { entry: data ? fromLogRow(data) : null })
}

export async function dbDeleteTimeLog(id) {
  const { data, error } = await supabase.from('time_logs').delete().eq('id', id).select()
  if (error) return done(error)
  if (!data?.length) return { ok: false, error: 'You don’t have permission to do that.' }
  return { ok: true }
}

export async function dbCreateSprint(row) {
  const { data, error } = await supabase.from('sprints').insert(row).select().single()
  return done(error, { sprint: data })
}

export async function dbUpdateSprint(id, patch) {
  const { data, error } = await supabase.from('sprints').update(patch).eq('id', id).select().maybeSingle()
  if (error) return done(error)
  if (!data) return { ok: false, error: 'You don’t have permission to do that.' }
  return { ok: true, sprint: data }
}

export async function dbCreateTask(row) {
  const { data, error } = await supabase.from('tasks').insert(row).select().single()
  return done(error, { task: data })
}

export async function dbUpdateTask(id, patch) {
  const { data, error } = await supabase.from('tasks').update(patch).eq('id', id).select().maybeSingle()
  if (error) return done(error)
  if (!data) return { ok: false, error: 'You don’t have permission to do that.' }
  return { ok: true, task: data }
}

export async function dbDeleteTask(id) {
  const { data, error } = await supabase.from('tasks').delete().eq('id', id).select()
  if (error) return done(error)
  if (!data?.length) return { ok: false, error: 'You don’t have permission to do that.' }
  return { ok: true }
}

export async function dbInsertActivity(entry) {
  const { error } = await supabase.from('activity').insert(toActivityRow(entry))
  return done(error)
}

export async function dbCreateProject(project, memberIds) {
  const { data, error } = await supabase.rpc('create_project', {
    p_name: project.name,
    p_slug: project.slug,
    p_key: project.key,
    p_type: project.type,
    p_status: project.status,
    p_client: project.client,
    p_color: project.color,
    p_description: project.description,
    p_member_ids: memberIds,
  })
  if (error) return done(error)
  const m = await supabase.from('project_members').select('*').eq('project_id', data.id)
  if (m.error) return done(m.error)
  return { ok: true, project: data, members: m.data }
}

export async function dbUpdateProject(id, patch) {
  const { data, error } = await supabase.from('projects').update(patch).eq('id', id).select().maybeSingle()
  if (error) return done(error)
  if (!data) return { ok: false, error: 'You don’t have permission to do that.' }
  return { ok: true, project: data }
}

export async function dbAddMember(projectId, userId) {
  const { data, error } = await supabase.from('project_members').insert({ project_id: projectId, user_id: userId }).select().single()
  return done(error, { member: data })
}

export async function dbRemoveMember(projectId, userId) {
  const { data, error } = await supabase.from('project_members').delete().eq('project_id', projectId).eq('user_id', userId).select()
  if (error) return done(error)
  if (!data?.length) return { ok: false, error: 'You don’t have permission to do that.' }
  return { ok: true }
}

export async function dbSetProjectLead(projectId, userId) {
  const { error } = await supabase.rpc('set_project_lead', { p_project: projectId, p_user: userId })
  return done(error)
}

/** Admin only: set which company a person belongs to (clients are matched to projects by company). */
export async function dbSetUserCompany(userId, company) {
  const { error } = await supabase.rpc('set_user_company', { target: userId, new_company: company })
  return done(error)
}

/**
 * A REAL client approves / asks for changes on a deliverable in "Ready for review".
 * Clients can't write to tasks directly; this one database action does the checks and the saving.
 * Returns the updated task and the latest history entries so the screen can refresh.
 */
export async function dbClientDecide(taskId, decision, feedback) {
  const { error } = await supabase.rpc('client_decide_task', { p_task: taskId, p_decision: decision, p_feedback: feedback ?? null })
  if (error) return done(error)
  const { data: task, error: e1 } = await supabase.from('tasks').select('*').eq('id', taskId).maybeSingle()
  if (e1 || !task) return done(e1 ?? { message: 'Saved, but the screen could not refresh. Please reload.' })
  const [recent, miles] = await Promise.all([
    supabase.from('activity').select('*').eq('project_id', task.project_id).order('at', { ascending: false }).limit(50),
    supabase.from('activity').select('*').eq('project_id', task.project_id).eq('kind', 'MILESTONE'),
  ])
  const activity = [...(recent.data ?? []), ...(miles.data ?? [])].map(fromActivityRow)
  return { ok: true, task, activity }
}
