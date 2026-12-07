import { useMemo, useState } from 'react'
import { Star, UserPlus, UserMinus, Search, ShieldCheck, AlertTriangle } from 'lucide-react'
import Card from '../../components/ui/Card'
import Avatar from '../../components/ui/Avatar'
import { RoleBadge, Pill } from '../../components/ui/Badges'
import { EmptyState } from '../../components/ui/Feedback'
import { ConfirmModal } from '../../components/ui/Modal'
import ProjectHeader, { ProjectCrumbs } from './ProjectHeader'
import { useProjectMembers } from '../../store/selectors'
import { useProjectsStore } from '../../store/projectsStore'
import { useUiStore } from '../../store/uiStore'
import { isEligibleMember } from '../../lib/projectRules'
import { ROLES } from '../../lib/permissions'
import { shortDate } from '../../lib/format'

const GROUPS = [
  { role: ROLES.ADMIN, label: 'Admins' },
  { role: ROLES.DEV, label: 'Developers' },
  { role: ROLES.CLIENT, label: 'Clients' },
]

/**
 * Admin-only member allocation for one project. The route is guarded by
 * PROVISION_PROJECTS, and every store action re-checks it. Eligibility follows
 * the isolation rule in lib/projectRules.js (clients: own company's client work only).
 */
export default function MembersManager({ project }) {
  const users = useProjectsStore((s) => s.users)
  const members = useProjectMembers(project.id)
  const addMember = useProjectsStore((s) => s.addMember)
  const removeMember = useProjectsStore((s) => s.removeMember)
  const setProjectLead = useProjectsStore((s) => s.setProjectLead)
  const push = useUiStore((s) => s.pushToast)
  const [q, setQ] = useState('')
  const [removing, setRemoving] = useState(null)
  const archived = project.status === 'ARCHIVED'

  const memberIds = new Set(members.map((m) => m.user_id))
  const notMembers = users.filter((u) => !memberIds.has(u.id))
  const eligible = useMemo(
    () => notMembers.filter((u) => isEligibleMember(u, project) && `${u.name} ${u.title} ${u.company ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())),
    [notMembers, project, q],
  )
  const blocked = notMembers.filter((u) => !isEligibleMember(u, project)).length

  const fail = (res) => res.ok || (push({ title: 'Couldn’t update members', body: res.error, tone: 'danger' }), false)
  const add = async (u) => { const r = await addMember(project.id, u.id); if (fail(r)) push({ title: `${u.name} added`, body: `Now a member of ${project.name}.`, tone: 'success' }) }
  const confirmRemove = async () => {
    const u = removing
    const r = await removeMember(project.id, u.id)
    setRemoving(null)
    if (fail(r)) push({ title: `${u.name} removed`, body: `They no longer have access to ${project.name}.`, tone: 'info' })
  }
  const toggleLead = async (m) => { const r = await setProjectLead(project.id, m.is_project_lead ? null : m.user_id); fail(r) }

  return (
    <>
      <ProjectCrumbs project={project} label="Members" />
      <ProjectHeader project={project} />

      <div className="row g-3">
        <div className="col-12 col-xl-7">
          <Card title="Project team" subtitle={`${members.length} member${members.length === 1 ? '' : 's'} with access to ${project.name}`} flush>
            {members.length === 0 ? (
              <EmptyState title="No members" description="Add people from the list to give them access to this project." />
            ) : (
              GROUPS.map((g) => {
                const list = members.filter((m) => m.user.role === g.role)
                if (!list.length) return null
                return (
                  <div key={g.role}>
                    <div className="ap-group-label" style={{ paddingLeft: '1.25rem' }}>{g.label} · {list.length}</div>
                    {list.map((m) => (
                      <div key={m.id} className="ap-row">
                        <div className="ap-person flex-grow-1">
                          <Avatar user={m.user} size={36} presence />
                          <div className="ap-person__meta">
                            <div className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{m.user.name}</div>
                            <div className="text-muted-2 ap-truncate" style={{ fontSize: '0.78rem' }}>{m.user.company ?? m.user.title} · joined {shortDate(m.joined_at)}</div>
                          </div>
                        </div>
                        <span className="ap-hide-mobile"><RoleBadge role={m.user.role} /></span>
                        <button
                          className={`ap-icon-btn ap-lead-btn ${m.is_project_lead ? 'is-on' : ''}`}
                          disabled={archived || m.user.role === ROLES.CLIENT}
                          onClick={() => toggleLead(m)}
                          aria-pressed={m.is_project_lead}
                          aria-label={m.is_project_lead ? `Remove Project Lead label from ${m.user.name}` : `Mark ${m.user.name} as Project Lead`}
                          title={m.user.role === ROLES.CLIENT ? 'Clients can’t be Project Lead' : 'Project Lead (label only — no extra permissions)'}
                        >
                          <Star size={17} fill={m.is_project_lead ? 'currentColor' : 'none'} />
                        </button>
                        <button className="ap-icon-btn" disabled={archived} onClick={() => setRemoving(m.user)} aria-label={`Remove ${m.user.name}`} title="Remove from project"><UserMinus size={17} /></button>
                      </div>
                    ))}
                  </div>
                )
              })
            )}
          </Card>
          <div className="text-faint mt-2 d-flex align-items-center gap-1" style={{ fontSize: '0.78rem' }}><ShieldCheck size={13} /> Admins can open every project regardless of membership. “Project Lead” is a label only.</div>
        </div>

        <div className="col-12 col-xl-5">
          <Card title="Available people" subtitle="Eligible for this project" flush>
            <div className="px-3 pb-2 pt-1">
              <div className="ap-filters__search ap-filters mb-0" style={{ display: 'block', maxWidth: 'none' }}>
                <div className="ap-filters__search" style={{ maxWidth: 'none' }}>
                  <Search size={16} />
                  <input className="form-control" placeholder="Search people…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search available people" />
                </div>
              </div>
            </div>
            {eligible.length === 0 ? (
              <EmptyState icon={UserPlus} title={q ? 'No one matches' : 'Everyone eligible is on the team'} description={q ? 'Try a different name.' : 'There’s nobody left to add to this project.'} />
            ) : (
              GROUPS.map((g) => {
                const list = eligible.filter((u) => u.role === g.role)
                if (!list.length) return null
                return (
                  <div key={g.role}>
                    <div className="ap-group-label" style={{ paddingLeft: '1.25rem' }}>{g.label}</div>
                    {list.map((u) => (
                      <div key={u.id} className="ap-row">
                        <div className="ap-person flex-grow-1">
                          <Avatar user={u} size={34} />
                          <div className="ap-person__meta"><div className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{u.name}</div><div className="text-muted-2 ap-truncate" style={{ fontSize: '0.78rem' }}>{u.company ?? u.title}</div></div>
                        </div>
                        <button className="btn btn-outline-neutral btn-sm d-inline-flex align-items-center gap-1" disabled={archived} onClick={() => add(u)}><UserPlus size={14} /> Add</button>
                      </div>
                    ))}
                  </div>
                )
              })
            )}
          </Card>
          {blocked > 0 && (
            <div className="ap-banner mt-3" style={{ background: 'var(--ap-primary-50)', borderColor: 'var(--ap-primary-100)', color: 'var(--ap-primary-700)' }}>
              <AlertTriangle size={16} />
              <div className="ap-banner__text" style={{ fontSize: '0.82rem' }}>
                {blocked} client user{blocked === 1 ? ' is' : 's are'} hidden by project isolation. {project.type === 'INTERNAL_SAAS' ? 'Clients can’t join internal SaaS projects.' : `Only ${project.client} contacts can join this project.`}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal open={!!removing} onClose={() => setRemoving(null)} onConfirm={confirmRemove} title={`Remove ${removing?.name ?? ''}?`} confirmLabel="Remove from project" tone="danger">
        They will immediately lose access to {project.name}. You can add them again later.
      </ConfirmModal>
    </>
  )
}
