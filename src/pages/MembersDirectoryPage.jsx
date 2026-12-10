import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, UsersRound, SearchX } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import Avatar from '../components/ui/Avatar'
import { RoleBadge } from '../components/ui/Badges'
import { EmptyState } from '../components/ui/Feedback'
import { useProjectsStore } from '../store/projectsStore'
import { ROLE_LABELS } from '../lib/permissions'
import { useCurrentUser } from '../store/selectors'
import { useUiStore } from '../store/uiStore'

/** Real mode: admins set a client's company here (it decides which client projects they can join). */
function CompanyEditor({ user }) {
  const setUserCompany = useProjectsStore((s) => s.setUserCompany)
  const push = useUiStore((s) => s.pushToast)
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(user.company ?? '')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    const r = await setUserCompany(user.id, value)
    setBusy(false)
    if (r.ok) { setEditing(false); push({ title: 'Company saved', body: `${user.name}: ${value.trim() || 'no company'}`, tone: 'success' }) }
    else push({ title: 'Could not save company', body: r.error, tone: 'danger' })
  }
  if (!editing) {
    return <button type="button" className="btn btn-sm btn-link p-0" onClick={() => { setValue(user.company ?? ''); setEditing(true) }}>{user.company ? 'Change company' : 'Set company'}</button>
  }
  return (
    <div className="d-flex gap-1 mt-1">
      <input className="form-control form-control-sm" style={{ maxWidth: 170 }} value={value} maxLength={80} onChange={(e) => setValue(e.target.value)} placeholder="Company name" aria-label={`Company for ${user.name}`} />
      <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={save}>Save</button>
      <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
    </div>
  )
}

const ROLE_WARNING = {
  ADMIN: 'Admins can see and change everything, including every client’s projects. Only make someone an admin if you trust them fully.',
  DEV: 'Developers see the projects they are added to, and the internal channel. They never see other clients’ data.',
  CLIENT: 'Clients only see their own company’s projects and the client channel.',
}

/** A new sign-up starts as a client with no company: nobody has confirmed their role yet. */
export const isUnconfirmed = (user) => user.role === 'CLIENT' && !user.company

/**
 * Real mode: admins give people their role here. New sign-ups show "Not confirmed" until an admin picks
 * Admin, Developer or Client. Only Client asks for a company name (it decides which client projects they can join).
 */
function RoleEditor({ user, isSelf }) {
  const setUserRole = useProjectsStore((s) => s.setUserRole)
  const setUserCompany = useProjectsStore((s) => s.setUserCompany)
  const push = useUiStore((s) => s.pushToast)
  const unconfirmed = isUnconfirmed(user)
  const [pending, setPending] = useState(null)
  const [company, setCompany] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const cancel = () => { setPending(null); setCompany(''); setError('') }
  const confirm = async () => {
    const needsCompany = pending === 'CLIENT' && (unconfirmed || user.role !== 'CLIENT')
    if (needsCompany && !company.trim()) { setError('Enter the company name first.'); return }
    setBusy(true)
    let r = user.role === pending ? { ok: true } : await setUserRole(user.id, pending)
    if (r.ok && needsCompany) r = await setUserCompany(user.id, company)
    setBusy(false)
    if (r.ok) { push({ title: 'Role confirmed', body: `${user.name} is now ${ROLE_LABELS[pending]}${needsCompany ? ` at ${company.trim()}` : ''}`, tone: 'success' }); cancel() }
    else setError(r.error)
  }

  return (
    <div className="mt-1">
      <select className="form-select form-select-sm" style={{ maxWidth: 190 }} value={pending ?? (unconfirmed ? '' : user.role)} disabled={isSelf || busy} title={isSelf ? 'You can’t change your own role' : undefined} aria-label={`Role for ${user.name}`}
        onChange={(e) => { setError(''); setPending(!e.target.value || (e.target.value === user.role && !unconfirmed) ? null : e.target.value) }}>
        {unconfirmed && <option value="">Choose a role…</option>}
        {Object.keys(ROLE_LABELS).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
      </select>
      {pending && (
        <div className="mt-2 p-2 rounded" style={{ background: 'var(--ap-surface-2, rgba(0,0,0,0.04))', maxWidth: 300, fontSize: '0.78rem', whiteSpace: 'normal' }}>
          <div className="fw-600">Make {user.name} {ROLE_LABELS[pending]}?</div>
          <div className="text-muted-2 mb-2">{ROLE_WARNING[pending]}</div>
          {pending === 'CLIENT' && (unconfirmed || user.role !== 'CLIENT') && (
            <input className="form-control form-control-sm mb-2" value={company} maxLength={80} onChange={(e) => { setCompany(e.target.value); setError('') }} placeholder="Enter company name" aria-label={`Company for ${user.name}`} autoFocus />
          )}
          {error && <div className="text-danger mb-2">{error}</div>}
          <div className="d-flex gap-1">
            <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={confirm}>Confirm</button>
            <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={cancel}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Real mode: take a person's access away completely. They can still log in later and wait for approval again. */
function RemoveAccess({ user }) {
  const revokeUserAccess = useProjectsStore((s) => s.revokeUserAccess)
  const push = useUiStore((s) => s.pushToast)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const go = async () => {
    setBusy(true)
    const r = await revokeUserAccess(user.id)
    setBusy(false)
    if (r.ok) { setAsking(false); push({ title: 'Access removed', body: `${user.name} is off all projects. If they log in, they will wait for approval again.`, tone: 'success' }) }
    else setError(r.error)
  }
  if (!asking) return <div><button type="button" className="btn btn-sm btn-link text-danger p-0 mt-1" onClick={() => { setError(''); setAsking(true) }}>Remove access</button></div>
  return (
    <div className="mt-2 p-2 rounded" style={{ background: 'var(--ap-surface-2, rgba(0,0,0,0.04))', maxWidth: 300, fontSize: '0.78rem', whiteSpace: 'normal' }}>
      <div className="fw-600">Remove {user.name}’s access?</div>
      <div className="text-muted-2 mb-2">They will be taken off every project and lose their role. Their account stays, so they can log in later, and you can give them a role and projects again. Their past messages and tasks are kept.</div>
      {error && <div className="text-danger mb-2">{error}</div>}
      <div className="d-flex gap-1">
        <button type="button" className="btn btn-sm btn-danger" disabled={busy} onClick={go}>Remove access</button>
        <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={() => setAsking(false)}>Cancel</button>
      </div>
    </div>
  )
}

/** Admin-only directory of everyone in the workspace and the projects they belong to. */
export default function MembersDirectoryPage() {
  const me = useCurrentUser()
  const users = useProjectsStore((s) => s.users)
  const projects = useProjectsStore((s) => s.projects)
  const members = useProjectsStore((s) => s.members)
  const source = useProjectsStore((s) => s.source)
  const [q, setQ] = useState('')
  const [role, setRole] = useState('ALL')

  const rows = useMemo(
    () =>
      users
        .filter((u) => (role === 'ALL' || u.role === role) && `${u.name} ${u.email} ${u.title} ${u.company ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))
        .map((u) => ({ user: u, projects: members.filter((m) => m.user_id === u.id).map((m) => projects.find((p) => p.id === m.project_id)).filter(Boolean) })),
    [users, projects, members, q, role],
  )

  return (
    <>
      <PageHeader title="Members & Access" subtitle={`${users.length} people in the workspace. ${source === 'real' ? 'New sign-ups start as clients: set their role here, then add them to projects from each project’s Members tab.' : 'Allocate them to projects from each project’s Members tab.'}`} />
      <div className="ap-filters">
        <div className="ap-filters__search"><Search size={16} /><input className="form-control" placeholder="Search people…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" /></div>
        <select className="form-select" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
          <option value="ALL">All roles</option>
          {Object.keys(ROLE_LABELS).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
      </div>

      <div className="ap-card" style={{ overflow: 'hidden' }}>
        {rows.length === 0 ? (
          <EmptyState icon={q || role !== 'ALL' ? SearchX : UsersRound} title="No people found" description="Try a different search or role filter." />
        ) : (
          <div className="table-responsive">
            <table className="ap-table">
              <thead><tr><th>Person</th><th>Role</th><th>Organisation</th><th>Projects</th></tr></thead>
              <tbody>
                {rows.map(({ user, projects: ps }) => (
                  <tr key={user.id}>
                    <td><div className="ap-person"><Avatar user={user} size={36} presence /><div className="ap-person__meta"><div className="fw-600" style={{ color: 'var(--ap-text)' }}>{user.name}</div><div className="text-muted-2" style={{ fontSize: '0.78rem' }}>{user.email}</div></div></div></td>
                    <td>{source === 'real' && isUnconfirmed(user) ? <span className="ap-chip ap-chip--muted">Role not confirmed</span> : <RoleBadge role={user.role} />}{source === 'real' && <RoleEditor user={user} isSelf={user.id === me?.id} />}{source === 'real' && user.id !== me?.id && !(isUnconfirmed(user) && ps.length === 0) && <RemoveAccess user={user} />}</td>
                    <td className="text-muted-2">{source === 'real' && isUnconfirmed(user) ? 'Not set yet' : (user.company ?? 'MOVA')}<div style={{ fontSize: '0.76rem' }}>{user.title}</div>{source === 'real' && user.role === 'CLIENT' && user.company && <CompanyEditor user={user} />}</td>
                    <td>
                      {ps.length === 0 ? <span className="text-faint">No projects</span> : (
                        <div className="d-flex flex-wrap gap-1">
                          {ps.map((p) => (
                            <Link key={p.id} to={`/projects/${p.slug}/members`} className={`ap-chip ${p.status === 'ARCHIVED' ? 'ap-chip--muted' : ''}`} title={p.status === 'ARCHIVED' ? 'Archived' : undefined}><i style={{ background: p.color }} />{p.name}</Link>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
