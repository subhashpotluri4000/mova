import { Link } from 'react-router-dom'
import { differenceInCalendarDays } from 'date-fns'
import { Building2, Boxes, Star, Rocket, UsersRound, CalendarDays, Hash, Mail } from 'lucide-react'
import Card from '../../components/ui/Card'
import CountUp from '../../components/ui/CountUp'
import Avatar from '../../components/ui/Avatar'
import { RoleBadge, Pill } from '../../components/ui/Badges'
import { ProgressBar, EmptyState } from '../../components/ui/Feedback'
import { Can } from '../../components/guards/guards'
import { ActivityCard } from '../dashboard/DashboardWidgets'
import ProjectHeader, { ProjectCrumbs } from './ProjectHeader'
import ClientProjectOverview from '../portal/ClientProjectOverview'
import PostUpdateCard from '../portal/PostUpdateCard'
import { useCurrentUser, useProjectMembers, useVisibleTasks, useVisibleActivity } from '../../store/selectors'
import { useTasksStore } from '../../store/tasksStore'
import { ACTIONS, ROLES } from '../../lib/permissions'
import { pipelineCounts, clientPhaseCounts, completion } from '../../lib/metrics'
import { shortDate } from '../../lib/format'

function ProgressCard({ tasks, isClient }) {
  const pct = completion(tasks)
  const data = isClient ? clientPhaseCounts(tasks) : pipelineCounts(tasks)
  return (
    <Card title="Overall progress" subtitle={isClient ? 'Based on the features shared with you' : 'Tasks marked Done'}>
      <div className="d-flex align-items-end justify-content-between mb-2">
        <span className="ap-stat__value"><CountUp value={`${pct}%`} /></span>
        <span className="text-muted-2">{tasks.filter((t) => t.status === 'DONE').length} of {tasks.length} done</span>
      </div>
      <ProgressBar value={pct} tone={pct === 100 ? 'success' : undefined} />
      <div className="row g-3 mt-2">
        {data.map((d) => (
          <div key={d.value} className="col-6 col-md">
            <div className="ap-stat-mini"><b>{d.count}</b><span className="d-flex align-items-center gap-1"><i style={{ width: 8, height: 8, borderRadius: 3, background: d.color, display: 'inline-block' }} />{d.label}</span></div>
          </div>
        ))}
      </div>
    </Card>
  )
}

function SprintCard({ project, tasks }) {
  const sprints = useTasksStore((s) => s.sprints).filter((s) => s.project_id === project.id && s.state === 'ACTIVE')
  return (
    <Card title="Active sprint" subtitle="Current sprint summary" flush>
      {sprints.length === 0 ? (
        <EmptyState icon={Rocket} title="No active sprint" description={project.status === 'ARCHIVED' ? 'Sprints are paused while the project is archived.' : 'Sprints planned in Phase 2 will appear here.'} />
      ) : (
        sprints.map((s) => {
          const mine = tasks.filter((t) => t.sprint_id === s.id)
          const pct = completion(mine)
          const left = differenceInCalendarDays(new Date(s.ends_at), new Date())
          return (
            <div key={s.id} className="ap-row d-block">
              <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
                <span className="fw-600" style={{ color: 'var(--ap-text)' }}>{s.name}</span>
                <Pill tone={left < 0 ? 'danger' : 'info'} icon={CalendarDays}>{left < 0 ? `${-left}d overdue` : left === 0 ? 'Ends today' : `${left}d left`}</Pill>
              </div>
              <div className="text-muted-2 mt-1">{s.goal}</div>
              <div className="d-flex align-items-center gap-2 mt-3">
                <div className="flex-grow-1"><ProgressBar value={pct} /></div>
                <span className="tabular text-muted-2">{mine.filter((t) => t.status === 'DONE').length}/{mine.length} tasks</span>
              </div>
              <div className="text-faint mt-2" style={{ fontSize: '0.76rem' }}>{shortDate(s.starts_at)} → {shortDate(s.ends_at)}</div>
            </div>
          )
        })
      )}
    </Card>
  )
}

function TeamCard({ project, members }) {
  return (
    <Card
      title="Team"
      subtitle={`${members.length} member${members.length === 1 ? '' : 's'}`}
      action={<Can action={ACTIONS.PROVISION_PROJECTS}><Link className="btn btn-ghost btn-sm" to={`/projects/${project.slug}/members`}><UsersRound size={14} className="me-1" />Manage</Link></Can>}
      flush
    >
      {members.length === 0 ? <EmptyState title="No members yet" description="Members are allocated by an Admin." /> : members.map((m) => (
        <div key={m.id} className="ap-row">
          <div className="ap-person flex-grow-1">
            <Avatar user={m.user} size={34} presence />
            <div className="ap-person__meta">
              <div className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{m.user.name}{m.is_project_lead && <Star size={13} fill="currentColor" color="var(--ap-warning)" className="ms-1" aria-label="Project Lead" />}</div>
              <div className="text-muted-2 ap-truncate" style={{ fontSize: '0.78rem' }}>{m.user.company ?? m.user.title}</div>
            </div>
          </div>
          {m.is_project_lead && <Pill tone="warning">Lead</Pill>}
          <RoleBadge role={m.role_override ?? m.user.role} />
        </div>
      ))}
    </Card>
  )
}

/** Staff keep the Phase 1 overview; clients get their own plain-language overview. */
export default function ProjectOverview({ project }) {
  const user = useCurrentUser()
  return user.role === ROLES.CLIENT ? <ClientProjectOverview project={project} /> : <StaffProjectOverview project={project} />
}

function StaffProjectOverview({ project }) {
  const user = useCurrentUser()
  const isClient = user.role === ROLES.CLIENT
  const members = useProjectMembers(project.id)
  const allTasks = useVisibleTasks()
  const allActivity = useVisibleActivity()
  const tasks = allTasks.filter((t) => t.project_id === project.id)
  const activity = allActivity.filter((a) => a.project_id === project.id)
  const contacts = members.filter((m) => m.user.role === ROLES.CLIENT)

  return (
    <>
      <ProjectCrumbs project={project} label="Overview" />
      <ProjectHeader project={project} />

      <div className="row g-3">
        <div className="col-12 col-xl-8 d-flex flex-column gap-3">
          <Card title="About this project">
            <p className="mb-4" style={{ color: 'var(--ap-text-2)', fontSize: '0.95rem' }}>{project.description}</p>
            <dl className="ap-kv row row-cols-2 row-cols-md-4 g-0 mb-0">
              <div className="col"><dt>Type</dt><dd>{project.type === 'CLIENT_WORK' ? 'Client Work' : 'Internal SaaS'}</dd></div>
              <div className="col"><dt>Status</dt><dd>{project.status === 'ACTIVE' ? 'Active' : 'Archived'}</dd></div>
              <div className="col"><dt>Created</dt><dd>{shortDate(project.created_at)}</dd></div>
              <div className="col"><dt>Project key</dt><dd className="d-flex align-items-center gap-1"><Hash size={13} />{project.key}</dd></div>
            </dl>
          </Card>

          <Card title="Client" subtitle={project.client ? 'Who this project is delivered for' : 'No external client'}>
            {project.client ? (
              <div className="d-flex flex-column gap-3">
                <div className="d-flex align-items-center gap-3">
                  <div className="ap-stat__icon" style={{ width: 42, height: 42, borderRadius: 12 }}><Building2 size={20} /></div>
                  <div><div className="fw-600" style={{ color: 'var(--ap-text)' }}>{project.client}</div><div className="text-muted-2">Client work · {contacts.length} contact{contacts.length === 1 ? '' : 's'} on this project</div></div>
                </div>
                {contacts.length > 0 ? (
                  <div className="d-flex flex-wrap gap-3">
                    {contacts.map((c) => (
                      <div key={c.id} className="ap-person"><Avatar user={c.user} size={32} /><div className="ap-person__meta"><div className="fw-600" style={{ color: 'var(--ap-text)' }}>{c.user.name}</div><div className="text-muted-2 d-flex align-items-center gap-1" style={{ fontSize: '0.78rem' }}><Mail size={12} />{c.user.title}</div></div></div>
                    ))}
                  </div>
                ) : <div className="text-muted-2">No client contacts have been allocated yet.</div>}
              </div>
            ) : (
              <div className="d-flex align-items-center gap-3"><div className="ap-stat__icon ap-stat__icon--violet" style={{ width: 42, height: 42, borderRadius: 12 }}><Boxes size={20} /></div><div className="text-muted-2">This is an internal SaaS initiative. It’s isolated from every client and is never visible to clients.</div></div>
            )}
          </Card>

          <ProgressCard tasks={tasks} isClient={isClient} />
          {!isClient && <SprintCard project={project} tasks={tasks} />}
        </div>

        <div className="col-12 col-xl-4 d-flex flex-column gap-3">
          <TeamCard project={project} members={members} />
          <Can action={ACTIONS.MANAGE_TASKS}><PostUpdateCard project={project} /></Can>
          <ActivityCard activity={activity} />
        </div>
      </div>
    </>
  )
}
