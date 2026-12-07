import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, UsersRound, SearchX } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import Avatar from '../components/ui/Avatar'
import { RoleBadge } from '../components/ui/Badges'
import { EmptyState } from '../components/ui/Feedback'
import { useProjectsStore } from '../store/projectsStore'
import { ROLE_LABELS } from '../lib/permissions'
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

/** Admin-only directory of everyone in the workspace and the projects they belong to. */
export default function MembersDirectoryPage() {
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
      <PageHeader title="Members & Access" subtitle={`${users.length} people in the workspace. Allocate them to projects from each project’s Members tab.`} />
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
                    <td><RoleBadge role={user.role} /></td>
                    <td className="text-muted-2">{user.company ?? 'MOVA'}<div style={{ fontSize: '0.76rem' }}>{user.title}</div>{source === 'real' && user.role === 'CLIENT' && <CompanyEditor user={user} />}</td>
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
