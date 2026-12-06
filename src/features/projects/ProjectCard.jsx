import { Link, useNavigate } from 'react-router-dom'
import { MoreHorizontal, ExternalLink, Pencil, UsersRound, Archive, ArchiveRestore, Building2, Boxes, Star } from 'lucide-react'
import { ProjectTypeBadge, ProjectStatusBadge } from '../../components/ui/Badges'
import { AvatarGroup } from '../../components/ui/Avatar'
import { ProgressBar } from '../../components/ui/Feedback'
import { Dropdown, DropdownItem, DropdownSeparator } from '../../components/ui/Dropdown'
import Avatar from '../../components/ui/Avatar'
import { useProjectMembers, useCurrentUser } from '../../store/selectors'
import { projectProgress } from '../../lib/metrics'

/**
 * One project in the listing. `tasks` is already filtered for the viewer
 * (clients only get client-visible tasks), so progress is always safe to show.
 */
export default function ProjectCard({ project, tasks, isAdmin, highlight, onEdit, onArchive, onRestore, onOpenMembers }) {
  const navigate = useNavigate()
  const members = useProjectMembers(project.id)
  const isClient = useCurrentUser()?.role === 'CLIENT'
  const { pct, done, total } = projectProgress(tasks, project.id)
  const lead = members.find((m) => m.is_project_lead)
  const archived = project.status === 'ARCHIVED'

  return (
    <article id={`project-card-${project.id}`} className={`ap-card ap-card--interactive ap-proj-card ${archived ? 'ap-proj-card--archived' : ''} ${highlight ? 'is-new' : ''}`}>
      <div className="d-flex align-items-start gap-3">
        <div className="ap-proj-mark" style={{ background: project.color, width: 42, height: 42 }}>{project.key}</div>
        <div className="flex-grow-1 min-w-0">
          <h3 className="fs-6 mb-1 ap-truncate ap-proj-card__title">
            <Link to={`/projects/${project.slug}/overview`} className="stretched-link" style={{ color: 'inherit' }}>{project.name}</Link>
          </h3>
          <div className="d-flex gap-1 flex-wrap">
            <ProjectTypeBadge type={project.type} />
            <ProjectStatusBadge status={project.status} />
          </div>
        </div>
        {isAdmin && (
          <div className="ap-proj-card__menu">
            <Dropdown
              panelStyle={{ minWidth: 210 }}
              trigger={() => <button className="ap-icon-btn" style={{ width: 32, height: 32 }} aria-label={`Actions for ${project.name}`}><MoreHorizontal size={18} /></button>}
            >
              {(close) => (
                <>
                  <DropdownItem icon={ExternalLink} onClick={() => { close(); navigate(`/projects/${project.slug}/overview`) }}>Open overview</DropdownItem>
                  {!archived && <DropdownItem icon={Pencil} onClick={() => { close(); onEdit(project) }}>Edit details</DropdownItem>}
                  <DropdownItem icon={UsersRound} onClick={() => { close(); onOpenMembers(project) }}>Manage members</DropdownItem>
                  <DropdownSeparator />
                  {archived ? (
                    <DropdownItem icon={ArchiveRestore} onClick={() => { close(); onRestore(project) }}>Restore project</DropdownItem>
                  ) : (
                    <DropdownItem icon={Archive} danger onClick={() => { close(); onArchive(project) }}>Archive project</DropdownItem>
                  )}
                </>
              )}
            </Dropdown>
          </div>
        )}
      </div>

      <p className="ap-proj-card__desc">{project.description}</p>

      <div className="d-flex align-items-center gap-2 mb-3 text-muted-2">
        {project.client ? <Building2 size={15} /> : <Boxes size={15} />}
        <span className="ap-truncate">{project.client ? <>Client: <b style={{ color: 'var(--ap-text)' }}>{project.client}</b></> : 'Internal product · no client'}</span>
      </div>

      <div className="d-flex align-items-center gap-2">
        <div className="flex-grow-1"><ProgressBar value={pct} tone={pct === 100 ? 'success' : undefined} /></div>
        <span className="tabular fw-600" style={{ color: 'var(--ap-text)', width: 38, textAlign: 'right' }}>{pct}%</span>
      </div>
      <div className="text-faint mt-1" style={{ fontSize: '0.76rem' }}>{done} of {total} task{total === 1 ? '' : 's'} done</div>

      <div className="ap-proj-card__foot">
        {isClient ? (
          // Clients only ever see their Project Lead — never the internal team (no avatars, no head-count)
          lead ? (
            <div className="d-flex align-items-center gap-2 min-w-0"><Avatar user={lead.user} size={28} /><div className="min-w-0" style={{ lineHeight: 1.25 }}><div className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)', fontSize: '0.82rem' }}>{lead.user.name}</div><div className="text-muted-2" style={{ fontSize: '0.72rem' }}>Project Lead</div></div></div>
          ) : <span className="text-muted-2" style={{ fontSize: '0.78rem' }}>Project lead not assigned yet</span>
        ) : (
          <>
            <div className="d-flex align-items-center gap-2 min-w-0">
              <AvatarGroup users={members.map((m) => m.user)} max={4} size={28} />
              <span className="text-muted-2" style={{ fontSize: '0.78rem' }}>{members.length} member{members.length === 1 ? '' : 's'}</span>
            </div>
            {lead && <span className="text-muted-2 ap-truncate d-inline-flex align-items-center gap-1" style={{ fontSize: '0.76rem' }}><Star size={12} fill="currentColor" color="var(--ap-warning)" />{lead.user.name.split(' ')[0]}</span>}
          </>
        )}
      </div>
    </article>
  )
}
