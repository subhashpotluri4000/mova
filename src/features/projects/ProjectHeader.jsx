import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { ChevronDown, Pencil, Archive, ArchiveRestore, Check, Star, Building2, Boxes } from 'lucide-react'
import { ProjectTypeBadge, ProjectStatusBadge } from '../../components/ui/Badges'
import { AvatarGroup } from '../../components/ui/Avatar'
import { Dropdown, DropdownItem, DropdownHeading } from '../../components/ui/Dropdown'
import { ConfirmModal } from '../../components/ui/Modal'
import { Can } from '../../components/guards/guards'
import ProjectFormModal from './ProjectFormModal'
import { PROJECT_SECTIONS } from '../../pages/moduleInfo'
import { useCurrentUser, useProjectMembers } from '../../store/selectors'
import { useProjectsStore } from '../../store/projectsStore'
import { useUiStore } from '../../store/uiStore'
import { ACTIONS, can } from '../../lib/permissions'
import { PROJECT_STATUSES } from '../../lib/constants'
import { AlertTriangle } from 'lucide-react'

/**
 * Header shared by every project page: identity, badges, tabs, and — for Admins —
 * Edit + status management. Tabs are filtered by the central permissions.
 */
export default function ProjectHeader({ project }) {
  const user = useCurrentUser()
  const members = useProjectMembers(project.id)
  const setProjectStatus = useProjectsStore((s) => s.setProjectStatus)
  const push = useUiStore((s) => s.pushToast)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmArchive, setConfirmArchive] = useState(false)
  const archived = project.status === 'ARCHIVED'
  const isAdmin = can(user.role, ACTIONS.PROVISION_PROJECTS)
  const isClient = user.role === 'CLIENT'
  const lead = members.find((m) => m.is_project_lead)
  const tabs = Object.entries(PROJECT_SECTIONS).filter(([, s]) => !s.action || can(user.role, s.action))

  const changeStatus = async (status) => {
    if (status === project.status) return
    if (status === 'ARCHIVED') return setConfirmArchive(true)
    const r = await setProjectStatus(project.id, status)
    if (r.ok) push({ title: 'Project restored', body: `${project.name} is active again.`, tone: 'success' })
    else push({ title: 'Couldn’t restore the project', body: r.error, tone: 'danger' })
  }
  const doArchive = async () => {
    const r = await setProjectStatus(project.id, 'ARCHIVED')
    if (r.ok) push({ title: 'Project archived', body: `${project.name} was moved to Archived. Nothing was deleted.`, tone: 'info' })
    else push({ title: 'Couldn’t archive the project', body: r.error, tone: 'danger' })
    setConfirmArchive(false)
  }

  return (
    <>
      <div className="ap-card mb-3">
        <div className="ap-card__body pb-0">
          <div className="d-flex align-items-start gap-3 flex-wrap">
            <div className="ap-proj-mark" style={{ background: project.color, width: 48, height: 48, fontSize: '0.85rem' }}>{project.key}</div>
            <div className="flex-grow-1 min-w-0">
              <h1 className="fs-4 mb-1">{project.name}</h1>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <ProjectTypeBadge type={project.type} />
                {isAdmin ? (
                  <Dropdown
                    align="start"
                    panelStyle={{ minWidth: 220 }}
                    trigger={() => (
                      <button className="ap-status-btn" aria-label="Change project status"><ProjectStatusBadge status={project.status} /><ChevronDown size={14} /></button>
                    )}
                  >
                    {(close) => (
                      <>
                        <DropdownHeading>Project status</DropdownHeading>
                        {PROJECT_STATUSES.map((s) => (
                          <DropdownItem key={s.value} icon={s.value === 'ARCHIVED' ? Archive : ArchiveRestore} active={project.status === s.value} onClick={() => { close(); changeStatus(s.value) }}>
                            {s.label}
                            {project.status === s.value && <Check size={14} className="ms-2" />}
                          </DropdownItem>
                        ))}
                      </>
                    )}
                  </Dropdown>
                ) : (
                  <ProjectStatusBadge status={project.status} />
                )}
                <span className="text-muted-2 d-inline-flex align-items-center gap-1">
                  {project.client ? <><Building2 size={14} /> {project.client}</> : <><Boxes size={14} /> Internal product</>}
                </span>
                {lead && <span className="text-muted-2 d-inline-flex align-items-center gap-1"><Star size={13} fill="currentColor" color="var(--ap-warning)" /> Lead: {lead.user.name}</span>}
              </div>
            </div>
            <div className="d-flex align-items-center gap-3">
              {!isClient && <div className="ap-hide-mobile"><AvatarGroup users={members.map((m) => m.user)} max={5} size={30} /></div>}
              <Can action={ACTIONS.PROVISION_PROJECTS}>
                {archived ? (
                  <button className="btn btn-primary d-inline-flex align-items-center gap-2" onClick={() => changeStatus('ACTIVE')}><ArchiveRestore size={16} /> Restore</button>
                ) : (
                  <button className="btn btn-outline-neutral d-inline-flex align-items-center gap-2" onClick={() => setEditOpen(true)}><Pencil size={15} /> Edit</button>
                )}
              </Can>
            </div>
          </div>

          <nav className="ap-tabs mt-3 overflow-auto flex-nowrap" aria-label="Project sections">
            {tabs.map(([key, s]) => (
              <NavLink key={key} to={`/projects/${project.slug}/${key}`} className={({ isActive }) => `ap-tabs__tab ${isActive ? 'is-active' : ''}`} style={{ whiteSpace: 'nowrap' }}>{s.label}</NavLink>
            ))}
            {project.type === 'CLIENT_WORK' && <NavLink to={`/portal/${project.slug}`} className="ap-tabs__tab" style={{ whiteSpace: 'nowrap' }}>Client Portal</NavLink>}
          </nav>
        </div>
      </div>

      {archived && (
        <div className="ap-banner" role="status">
          <AlertTriangle size={18} />
          <div className="ap-banner__text"><b>This project is archived.</b> All of its data is preserved. It no longer counts as active{isAdmin ? ' — restore it to make changes.' : '.'}</div>
          {isAdmin && <button className="btn btn-sm btn-outline-neutral" onClick={() => changeStatus('ACTIVE')}>Restore project</button>}
        </div>
      )}

      <Can action={ACTIONS.PROVISION_PROJECTS}>
        <ProjectFormModal open={editOpen} onClose={() => setEditOpen(false)} project={project} />
        <ConfirmModal open={confirmArchive} onClose={() => setConfirmArchive(false)} onConfirm={doArchive} title={`Archive ${project.name}?`} confirmLabel="Archive project" tone="danger">
          It will be removed from the project switcher, sidebar and active counts. All tasks, members and history are kept, and you can restore it at any time.
        </ConfirmModal>
      </Can>
    </>
  )
}

export const ProjectCrumbs = ({ project, label }) => (
  <nav className="ap-page-header__crumbs mb-2" aria-label="Breadcrumb">
    <Link to="/projects">Projects</Link><span>/</span><span>{project.name}</span><span>/</span><span>{label}</span>
  </nav>
)
