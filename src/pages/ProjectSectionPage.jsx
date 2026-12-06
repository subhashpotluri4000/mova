import { useParams, Navigate } from 'react-router-dom'
import { channelId } from '../lib/chatRules'
import { useVisibleProjects, useCan, useRole } from '../store/selectors'
import { useProjectsStore } from '../store/projectsStore'
import { PROJECT_SECTIONS, PORTAL } from './moduleInfo'
import { ACTIONS, can } from '../lib/permissions'
import ModulePage from './ModulePage'
import NotFoundPage from './NotFoundPage'
import ForbiddenPage from './ForbiddenPage'
import ProjectHeader, { ProjectCrumbs } from '../features/projects/ProjectHeader'
import ProjectOverview from '../features/projects/ProjectOverview'
import MembersManager from '../features/projects/MembersManager'
import BoardView from '../features/tasks/BoardView'
import BacklogSprints from '../features/tasks/BacklogSprints'
import TimeView from '../features/tasks/TimeView'
import ClientPortalPage from '../features/portal/ClientPortalPage'

/**
 * /projects/:slug/:section  and  /portal/:slug
 * Enforces project-level isolation: a project you aren't a member of is a 403
 * (Admins can open everything), an unknown slug is a 404.
 */
export default function ProjectSectionPage({ portal = false }) {
  const { slug, section = 'overview' } = useParams()
  const role = useRole()
  const allProjects = useProjectsStore((s) => s.projects)
  const visible = useVisibleProjects()
  const canPortal = useCan(ACTIONS.VIEW_PROGRESS_DASHBOARD)

  const project = allProjects.find((p) => p.slug === slug)
  if (!project) return <NotFoundPage />
  if (!visible.some((p) => p.id === project.id)) {
    return <ForbiddenPage message="This project is isolated from your account. You can only open projects you’ve been added to." />
  }
  // Internal SaaS projects have no client, therefore no client portal.
  if (portal && project.type !== 'CLIENT_WORK') return <NotFoundPage />

  const info = portal ? PORTAL : PROJECT_SECTIONS[section]
  if (!info) return <NotFoundPage />
  if (portal && !canPortal) return <ForbiddenPage action={ACTIONS.VIEW_PROGRESS_DASHBOARD} />
  if (info.action && !can(role, info.action)) return <ForbiddenPage action={info.action} />

  // Built in Phase 3 (Module C): the four-stage client board. Clients see their own; Admin/Developer get a read-only preview.
  if (portal) return <ClientPortalPage project={project} />

  // Built in Phase 1
  if (!portal && section === 'overview') return <ProjectOverview project={project} />
  if (!portal && section === 'members') return <MembersManager project={project} />

  // Built in Phase 2 (Module B). Route guards above already limit these to roles holding MANAGE_TASKS / LOG_TIME.
  if (!portal && section === 'backlog') return <BacklogSprints project={project} />
  if (!portal && (section === 'board' || section === 'time')) {
    return (
      <>
        <ProjectCrumbs project={project} label={info.label} />
        <ProjectHeader project={project} />
        {section === 'board' ? <BoardView project={project} /> : <TimeView project={project} />}
      </>
    )
  }

  // Built in Phase 4 (Module D): a project's Chat tab opens its channel in the Chat module (clients → their updates channel).
  if (!portal && section === 'chat') return <Navigate to={`/chat/${channelId(project.id, role === 'CLIENT' ? 'updates' : 'internal')}`} replace />

  // Later phases: real route + guard + header, module body arrives in its phase
  return (
    <>
      <ProjectCrumbs project={project} label={info.label} />
      <ProjectHeader project={project} />
      <ModulePage info={info} title={info.label} crumbs={null} hideHeader />
    </>
  )
}
