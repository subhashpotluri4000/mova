// Talks to the REAL database (Supabase) for projects and project members.
// Pure helpers: they only fetch / save and return { ok, ... }. They never touch the stores.
// The database's security rules decide what each person may see or change; these calls just ask.
import { supabase } from './supabase'

/** Turn a database error into a sentence a person can read. */
export function friendlyDbError(error) {
  if (!error) return 'Something went wrong. Please try again.'
  if (error.code === '23505') return 'A project with this name or key already exists.'
  if (error.code === '42501' || error.code === 'PGRST116') return 'You don’t have permission to do that.'
  return error.message || 'Something went wrong. Please try again.'
}

const done = (error, extra = {}) => (error ? { ok: false, error: friendlyDbError(error) } : { ok: true, ...extra })

/** Everything the signed-in person is allowed to see (the database filters it for them). */
export async function fetchWorkspace() {
  const [pr, pj, mb] = await Promise.all([
    supabase.from('profiles').select('*'),
    supabase.from('projects').select('*').order('created_at', { ascending: false }),
    supabase.from('project_members').select('*'),
  ])
  const error = pr.error || pj.error || mb.error
  if (error) return done(error)
  return { ok: true, profiles: pr.data, projects: pj.data, members: mb.data }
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
