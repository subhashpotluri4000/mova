// ─────────────────────────────────────────────────────────────
// Access Control Matrix — Spec §4.1, encoded exactly once.
// Every button, route and nav item asks `can(role, ACTION)`.
// When a real backend arrives, this file is the frontend mirror of
// the API's RBAC middleware (the server still has the final say).
// ─────────────────────────────────────────────────────────────

export const ROLES = { ADMIN: 'ADMIN', DEV: 'DEV', CLIENT: 'CLIENT' }

export const ROLE_LABELS = {
  ADMIN: 'Admin',
  DEV: 'Developer',
  CLIENT: 'External Client',
}

export const ACTIONS = {
  PROVISION_PROJECTS: 'PROVISION_PROJECTS', // Provision Projects & Allocate Members
  MANAGE_TASKS: 'MANAGE_TASKS', // Create, Edit, and Delete Tasks
  DRAG_TASKS: 'DRAG_TASKS', // Drag-and-Drop Tasks Across Internal Columns
  LOG_TIME: 'LOG_TIME', // Log Billable/Non-Billable Work Hours
  VIEW_BILLABLE_REPORTS: 'VIEW_BILLABLE_REPORTS', // View Financial/Billable Time Reports
  VIEW_PROGRESS_DASHBOARD: 'VIEW_PROGRESS_DASHBOARD', // View Filtered Progress Dashboard
  SUBMIT_UAT_DECISION: 'SUBMIT_UAT_DECISION', // Submit UAT Feature Approvals / Revision Requests
  ACCESS_INTERNAL_CHANNEL: 'ACCESS_INTERNAL_CHANNEL', // Access #project-internal
  ACCESS_CLIENT_CHANNEL: 'ACCESS_CLIENT_CHANNEL', // Access #project-updates
  VIDEO_START: 'VIDEO_START', // Initiate WebRTC Video Sync
  VIDEO_JOIN: 'VIDEO_JOIN', // Join WebRTC Video Sync
}

// Matrix values: true = yes · false = no · 'scoped' = yes, but filtered
const MATRIX = {
  PROVISION_PROJECTS: { ADMIN: true, DEV: false, CLIENT: false },
  MANAGE_TASKS: { ADMIN: true, DEV: true, CLIENT: false },
  DRAG_TASKS: { ADMIN: true, DEV: true, CLIENT: false },
  LOG_TIME: { ADMIN: true, DEV: true, CLIENT: false },
  VIEW_BILLABLE_REPORTS: { ADMIN: true, DEV: false, CLIENT: false },
  VIEW_PROGRESS_DASHBOARD: { ADMIN: true, DEV: true, CLIENT: 'scoped' },
  SUBMIT_UAT_DECISION: { ADMIN: true, DEV: false, CLIENT: true },
  ACCESS_INTERNAL_CHANNEL: { ADMIN: true, DEV: true, CLIENT: false },
  ACCESS_CLIENT_CHANNEL: { ADMIN: true, DEV: true, CLIENT: true },
  VIDEO_START: { ADMIN: true, DEV: true, CLIENT: false },
  VIDEO_JOIN: { ADMIN: true, DEV: true, CLIENT: true },
}

// Human-readable rows for the on-screen matrix (spec wording preserved)
export const MATRIX_ROWS = [
  { action: 'PROVISION_PROJECTS', label: 'Provision Projects & Allocate Members' },
  { action: 'MANAGE_TASKS', label: 'Create, Edit, and Delete Tasks' },
  { action: 'DRAG_TASKS', label: 'Drag-and-Drop Tasks Across Internal Columns' },
  { action: 'LOG_TIME', label: 'Log Billable / Non-Billable Work Hours' },
  { action: 'VIEW_BILLABLE_REPORTS', label: 'View Financial / Billable Time Reports' },
  { action: 'VIEW_PROGRESS_DASHBOARD', label: 'View Filtered Progress Dashboard' },
  { action: 'SUBMIT_UAT_DECISION', label: 'Submit UAT Approvals / Revision Requests' },
  { action: 'ACCESS_INTERNAL_CHANNEL', label: 'Access #project-internal Chat Channel' },
  { action: 'ACCESS_CLIENT_CHANNEL', label: 'Access #project-updates Chat Channel' },
  { action: 'VIDEO_START', label: 'Initiate WebRTC Video Sync' },
  { action: 'VIDEO_JOIN', label: 'Join WebRTC Video Sync' },
]

/** Does this role have access to the action at all? */
export function can(role, action) {
  if (!role || !action) return false
  const v = MATRIX[action]?.[role]
  return v === true || v === 'scoped'
}

/** True when access exists but is filtered (the Client's progress dashboard). */
export function isScoped(role, action) {
  return MATRIX[action]?.[role] === 'scoped'
}

/** Raw matrix value — handy for rendering ✓ / ✗ / Scoped. */
export function matrixValue(role, action) {
  return MATRIX[action]?.[role] ?? false
}

/** Which roles may perform an action (used on the 403 page). */
export function rolesThatCan(action) {
  return Object.keys(ROLES).filter((r) => can(r, action))
}

// ── Project-level isolation (Spec §1.1 Multi-Tenancy) ────────
// Admins provision every project, so they see all of them.
// Developers and Clients only see projects they are members of.
export function getVisibleProjects(user, projects, members) {
  if (!user) return []
  if (user.role === ROLES.ADMIN) return projects
  const ids = new Set(members.filter((m) => m.user_id === user.id).map((m) => m.project_id))
  return projects.filter((p) => ids.has(p.id))
}

/** Effective role on a project: project_members.role_override wins if set. */
export function effectiveRole(user, projectId, members) {
  const m = members.find((x) => x.user_id === user.id && x.project_id === projectId)
  return m?.role_override ?? user.role
}
