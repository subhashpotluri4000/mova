import { Link } from 'react-router-dom'
import { CheckCircle2, ArrowRight } from 'lucide-react'
import Card from '../../components/ui/Card'
import Avatar, { AvatarGroup } from '../../components/ui/Avatar'
import { ProjectTypeBadge, ProjectStatusBadge, StatusBadge, PriorityBadge, Pill } from '../../components/ui/Badges'
import { ProgressBar, EmptyState } from '../../components/ui/Feedback'
import { pipelineCounts, clientPhaseCounts, completion } from '../../lib/metrics'
import { timeAgo } from '../../lib/format'
import { useProjectsStore } from '../../store/projectsStore'
import { useProjectMembers, useCurrentUser } from '../../store/selectors'
import { ROLES } from '../../lib/permissions'
import { ClientFeed, PhasePill } from '../portal/PortalBits'

// ── Pipeline: internal 5 stages for staff, 4 client phases for clients ──
export function PipelineCard({ tasks, isClient }) {
  const data = isClient ? clientPhaseCounts(tasks) : pipelineCounts(tasks)
  const total = tasks.length
  return (
    <Card title={isClient ? 'Progress by phase' : 'Task pipeline'} subtitle={`${total} ${isClient ? 'items shared with you' : 'tasks across your scope'}`}>
      <div className="ap-pipeline" role="img" aria-label="Task distribution">
        {data.map((d) => (
          <div key={d.value} className="ap-pipeline__seg" style={{ flexGrow: d.count, background: d.color, display: d.count ? 'block' : 'none' }} title={`${d.label}: ${d.count}`} />
        ))}
      </div>
      <div className="ap-legend">
        {data.map((d) => (
          <span key={d.value} className="ap-legend__item">
            <span className="ap-legend__sw" style={{ background: d.color }} /> {d.label} <b>{d.count}</b>
          </span>
        ))}
      </div>
    </Card>
  )
}

// ── Projects with progress ──
function ProjectRow({ project, tasks, isClient }) {
  const members = useProjectMembers(project.id)
  const mine = tasks.filter((t) => t.project_id === project.id)
  const pct = completion(mine)
  const to = isClient ? `/portal/${project.slug}` : `/projects/${project.slug}/overview`
  return (
    <Link to={to} className="ap-row ap-row--link">
      <div className="ap-proj-mark" style={{ background: project.color }}>{project.key}</div>
      <div className="flex-grow-1 min-w-0">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{project.name}</span>
          {!isClient && <ProjectTypeBadge type={project.type} />}
          {project.status === 'ARCHIVED' && <ProjectStatusBadge status={project.status} />}
        </div>
        <div className="d-flex align-items-center gap-2 mt-2">
          <div className="flex-grow-1"><ProgressBar value={pct} tone={pct === 100 ? 'success' : undefined} /></div>
          <span className="tabular text-muted-2" style={{ width: 38, textAlign: 'right' }}>{pct}%</span>
        </div>
      </div>
      {!isClient && <div className="ap-hide-mobile d-flex justify-content-end" style={{ width: 128 }}><AvatarGroup users={members.map((m) => m.user)} max={4} /></div>}
    </Link>
  )
}

export function ProjectsCard({ projects, tasks, isClient }) {
  return (
    <Card title={isClient ? 'Your projects' : 'Projects'} subtitle={isClient ? 'Milestone progress on work shared with you' : 'Completion based on tasks marked Done'} flush>
      {projects.length === 0 ? (
        <EmptyState title="No projects yet" description="Projects you’re added to will appear here." />
      ) : (
        projects.map((p) => <ProjectRow key={p.id} project={p} tasks={tasks} isClient={isClient} />)
      )}
    </Card>
  )
}

// ── Activity feed ──
/** `allTo`: when set (admin dashboard), the card links to the full Recent activity page. */
export function ActivityCard({ activity, allTo }) {
  const users = useProjectsStore((s) => s.users)
  const me = useCurrentUser()
  // Clients get client-safe wording (no developer names, no internal descriptions)
  if (me?.role === ROLES.CLIENT) return <Card title="Recent activity" flush><ClientFeed activity={activity} limit={7} /></Card>
  return (
    <Card title={allTo ? <Link to={allTo} className="ap-card__title-link">Recent activity</Link> : 'Recent activity'} flush
      action={allTo && <Link to={allTo} className="btn btn-ghost btn-sm d-inline-flex align-items-center gap-1">View all <ArrowRight size={14} /></Link>}>
      {activity.length === 0 ? (
        <EmptyState title="Nothing yet" description="Activity from your projects will show up here." />
      ) : (
        <ul className="ap-feed">
          {activity.slice(0, 7).map((a) => {
            const actor = users.find((u) => u.id === a.actor_id)
            return (
              <li key={a.id}>
                <Avatar user={actor} size={30} />
                <div className="min-w-0">
                  <div className="ap-feed__text">
                    <b style={{ color: 'var(--ap-text)' }}>{actor?.name?.split(' ')[0] ?? 'Someone'}</b> {a.kind === 'UPDATE' || a.kind === 'MILESTONE' ? (a.kind === 'UPDATE' ? 'posted a client update' : a.text) : a.text}
                    {a.task_key && <> <code className="tabular">{a.task_key}</code></>}
                  </div>
                  {(a.detail || a.kind === 'UPDATE') && <blockquote className="ap-feed__quote">{a.detail ?? a.text}</blockquote>}
                  <div className="ap-feed__time">{timeAgo(a.at)}</div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

// ── Compact task list (assigned to me / awaiting review) ──
export function TaskListCard({ title, subtitle, tasks, projects, isClient, emptyTitle, emptyText }) {
  return (
    <Card title={title} subtitle={subtitle} flush>
      {tasks.length === 0 ? (
        <EmptyState icon={CheckCircle2} title={emptyTitle} description={emptyText} />
      ) : (
        tasks.slice(0, 5).map((t) => {
          const p = projects.find((x) => x.id === t.project_id)
          const to = isClient ? `/portal/${p.slug}?task=${t.key}` : `/projects/${p.slug}/board?task=${t.key}`
          return (
            <Link key={t.id} to={to} className="ap-row ap-row--link">
              <div className="flex-grow-1 min-w-0">
                <div className="ap-truncate fw-600" style={{ color: 'var(--ap-text)' }}>{t.title}</div>
                <div className="d-flex align-items-center gap-2 mt-1">
                  <span className="text-faint tabular" style={{ fontSize: '0.75rem' }}>{t.key}</span>
                  {!isClient && <PriorityBadge priority={t.priority} />}
                </div>
              </div>
              {isClient ? <PhasePill status={t.status} /> : <StatusBadge status={t.status} />}
            </Link>
          )
        })
      )}
    </Card>
  )
}

export const ScopePill = ({ children, icon }) => <Pill tone="warning" icon={icon}>{children}</Pill>
