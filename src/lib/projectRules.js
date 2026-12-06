// Pure rules for projects: who may be a member, validation, slug/key helpers.
// No React, no stores — easy to unit-test and to mirror on a future backend.
import { ROLES } from './permissions'

export const norm = (s) => (s ?? '').trim().toLowerCase()

/**
 * Project isolation rule for membership:
 *  - Admins and Developers can be added to any project.
 *  - Clients can ONLY join CLIENT_WORK projects that belong to their own company.
 *    (So a client can never end up inside an internal SaaS project, or inside
 *    another client's project.)
 */
export function isEligibleMember(user, { type, client }) {
  if (user.role !== ROLES.CLIENT) return true
  return type === 'CLIENT_WORK' && !!norm(client) && norm(user.company) === norm(client)
}

/** Distinct client company names known to the workspace (for the Client field). */
export function clientCompanies(users) {
  return [...new Set(users.filter((u) => u.role === ROLES.CLIENT && u.company).map((u) => u.company))].sort()
}

export const slugify = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'project'

export function uniqueSlug(name, projects) {
  const base = slugify(name)
  const taken = new Set(projects.map((p) => p.slug))
  if (!taken.has(base)) return base
  let i = 2
  while (taken.has(`${base}-${i}`)) i++
  return `${base}-${i}`
}

/** 3-letter project key (LUM, NWD …) used for task keys and project marks. */
export function makeKey(name, projects) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean)
  let base = words.length >= 3 ? words.slice(0, 3).map((w) => w[0]).join('') : words.join('').slice(0, 3)
  base = (base + 'XXX').slice(0, 3).toUpperCase()
  const taken = new Set(projects.map((p) => p.key))
  if (!taken.has(base)) return base
  for (let i = 2; i < 10; i++) {
    const k = base.slice(0, 2) + i
    if (!taken.has(k)) return k
  }
  return base
}

// Same indigo-led palette as the design system; cycles for new projects.
export const PROJECT_COLORS = ['#4f46e5', '#0d9488', '#be185d', '#d97706', '#0284c7', '#7c3aed', '#475569', '#15803d']
export const nextColor = (projects) => PROJECT_COLORS[projects.length % PROJECT_COLORS.length]

/** Returns an object of field → message. Empty object = valid. */
export function validateProject(v, { projects, editingId = null }) {
  const e = {}
  const name = (v.name ?? '').trim()
  if (!name) e.name = 'Project name is required.'
  else if (name.length < 3) e.name = 'Use at least 3 characters.'
  else if (name.length > 60) e.name = 'Keep the name under 60 characters.'
  else if (projects.some((p) => p.id !== editingId && norm(p.name) === norm(name))) e.name = 'A project with this name already exists.'

  const desc = (v.description ?? '').trim()
  if (!desc) e.description = 'A short description is required.'
  else if (desc.length > 240) e.description = 'Keep the description under 240 characters.'

  if (!['CLIENT_WORK', 'INTERNAL_SAAS'].includes(v.type)) e.type = 'Choose a project type.'
  if (!['ACTIVE', 'ARCHIVED'].includes(v.status)) e.status = 'Choose a status.'

  if (v.type === 'CLIENT_WORK') {
    const c = (v.client ?? '').trim()
    if (!c) e.client = 'Client is required for client work.'
    else if (c.length > 60) e.client = 'Keep the client name under 60 characters.'
  }
  return e
}
