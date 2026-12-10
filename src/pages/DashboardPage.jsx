import { FolderKanban, Activity, FileCheck2, Wallet, ListChecks, GitPullRequest, Clock3, Rocket, Percent, CircleCheckBig, Hourglass, Filter, Table2 } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import { StatCard } from '../components/ui/Card'
import { Pill } from '../components/ui/Badges'
import { PipelineCard, ProjectsCard, ActivityCard, TaskListCard } from '../features/dashboard/DashboardWidgets'
import { useScope } from '../store/selectors'
import { useTasksStore } from '../store/tasksStore'
import { useUiStore } from '../store/uiStore'
import { ROLES, can, ACTIONS } from '../lib/permissions'
import { completion, sumHours, withinDays } from '../lib/metrics'
import { greeting, hours } from '../lib/format'
import ClientDashboard from '../features/portal/ClientDashboard'
import { useSessionStore } from '../store/sessionStore'
import { Hourglass as WaitIcon } from 'lucide-react'

/**
 * Role-aware dashboard (Spec §4.1: "View Filtered Progress Dashboard").
 * Admin and Developer see the full internal picture; the Client sees a scoped
 * view built only from client-visible tasks.
 */
export default function DashboardPage() {
  const { user, projects, tasks, timeLogs, activity, activeProject } = useScope()
  const sprints = useTasksStore((s) => s.sprints)
  const openMatrix = useUiStore((s) => s.openMatrix)
  const realMode = useSessionStore((s) => s.mode === 'real')
  const role = user.role
  const isClient = role === ROLES.CLIENT
  const isAdmin = role === ROLES.ADMIN

  // A new real account with no project yet: explain what happens next instead of showing an empty screen.
  if (realMode && !isAdmin && projects.length === 0) {
    return (
      <div className="ap-card p-4 mx-auto" style={{ maxWidth: 560, marginTop: '4rem' }}>
        <div className="d-flex align-items-center gap-2 mb-2"><WaitIcon size={20} /><h2 className="fs-5 mb-0">You’re in. Waiting for access.</h2></div>
        <p className="text-muted-2 mb-2">Your account is ready, but an admin still has to give you a role and add you to a project. Until then there is nothing to see.</p>
        <p className="text-muted-2 mb-0">Send your sign-up email (<strong>{user.email}</strong>) to the person who invited you. This page refreshes by itself within about 20 seconds once you have access.</p>
      </div>
    )
  }

  // Clients get their own dedicated dashboard (Phase 3). Everything above is unconditional so hook order never changes.
  if (isClient) return <ClientDashboard />

  const count = (...statuses) => tasks.filter((t) => statuses.includes(t.status)).length
  const mine = tasks.filter((t) => t.assignee_id === user.id && t.status !== 'DONE')
  // Only client-visible UAT tasks on CLIENT_WORK projects can await a client decision
  // (internal SaaS projects have no client to approve anything).
  const clientProjectIds = new Set(projects.filter((p) => p.type === 'CLIENT_WORK').map((p) => p.id))
  const uat = tasks.filter((t) => t.status === 'UAT' && t.is_visible_to_client && clientProjectIds.has(t.project_id))
  const activeProjects = projects.filter((p) => p.status === 'ACTIVE')
  const week = timeLogs.filter((l) => withinDays(l.logged_at, 7))
  const activeSprints = sprints.filter((s) => s.state === 'ACTIVE' && projects.some((p) => p.id === s.project_id)).length

  let stats
  if (isClient) {
    stats = [
      { label: 'Overall completion', value: `${completion(tasks)}%`, icon: Percent, tone: 'primary', hint: 'Across features shared with you' },
      { label: 'Awaiting your review', value: uat.length, icon: FileCheck2, tone: 'warning', hint: 'Ready for Review (UAT)' },
      { label: 'In progress', value: count('IN_PROGRESS', 'CODE_REVIEW'), icon: Hourglass, tone: 'info', hint: 'Currently being built' },
      { label: 'Approved', value: count('DONE'), icon: CircleCheckBig, tone: 'success', hint: 'Delivered and signed off' },
    ]
  } else if (isAdmin) {
    stats = [
      { label: 'Active projects', value: activeProjects.length, icon: FolderKanban, tone: 'primary', hint: `${activeProjects.filter((p) => p.type === 'CLIENT_WORK').length} client · ${activeProjects.filter((p) => p.type === 'INTERNAL_SAAS').length} internal` },
      { label: 'In flight', value: count('IN_PROGRESS', 'CODE_REVIEW'), icon: Activity, tone: 'info', hint: 'In progress + code review' },
      { label: 'Awaiting client UAT', value: uat.length, icon: FileCheck2, tone: 'warning', hint: 'Needs a client decision' },
      can(role, ACTIONS.VIEW_BILLABLE_REPORTS) && { label: 'Billable hours · 7d', value: hours(sumHours(week, { billable: true })), icon: Wallet, tone: 'success', hint: `${hours(sumHours(week, { billable: false }))} non-billable` },
    ].filter(Boolean)
  } else {
    stats = [
      { label: 'Assigned to me', value: mine.length, icon: ListChecks, tone: 'primary', hint: 'Open tasks' },
      { label: 'In code review', value: mine.filter((t) => t.status === 'CODE_REVIEW').length, icon: GitPullRequest, tone: 'violet', hint: 'Waiting on a reviewer' },
      { label: 'My hours · 7d', value: hours(sumHours(week.filter((l) => l.user_id === user.id))), icon: Clock3, tone: 'info', hint: 'Billable and non-billable' },
      { label: 'Active sprints', value: activeSprints, icon: Rocket, tone: 'success', hint: 'In your projects' },
    ]
  }

  const subtitle = isClient
    ? 'Here’s the latest on the work we’re delivering for you.'
    : isAdmin
      ? `Here’s how the agency is doing across ${projects.length} project${projects.length === 1 ? '' : 's'}.`
      : 'Here’s what’s on your plate today.'

  return (
    <>
      <PageHeader
        title={<>{greeting()}, <span className="ap-grad-text">{user.name.split(' ')[0]}</span></>}
        subtitle={subtitle}
        actions={
          <>
            {isClient && <Pill tone="warning" icon={Filter}>Scoped view</Pill>}
            {activeProject && <Pill tone="primary">Project: {activeProject.name}</Pill>}
            <button className="btn btn-outline-neutral d-inline-flex align-items-center gap-2" onClick={openMatrix}><Table2 size={16} /> Access matrix</button>
          </>
        }
      />

      <div className="row g-3 mb-3">
        {stats.map((s) => (
          <div key={s.label} className="col-6 col-xl-3"><StatCard {...s} /></div>
        ))}
      </div>

      <div className="row g-3">
        <div className="col-12 col-xl-8 d-flex flex-column gap-3">
          <PipelineCard tasks={tasks} isClient={isClient} />
          <ProjectsCard projects={projects} tasks={tasks} isClient={isClient} />
        </div>
        <div className="col-12 col-xl-4 d-flex flex-column gap-3">
          {isClient ? (
            <TaskListCard title="Needs your review" subtitle="Approve or request changes" tasks={uat} projects={projects} isClient emptyTitle="Nothing to review" emptyText="When a feature is ready for UAT it will appear here." />
          ) : isAdmin ? (
            <TaskListCard title="Awaiting client approval" subtitle="Tasks sitting in UAT" tasks={uat} projects={projects} emptyTitle="No tasks in UAT" emptyText="Nothing is waiting on a client right now." />
          ) : (
            <TaskListCard title="Assigned to you" subtitle="Open tasks, newest first" tasks={mine} projects={projects} emptyTitle="You’re clear" emptyText="No open tasks are assigned to you." />
          )}
          <ActivityCard activity={activity} allTo={user?.role === 'ADMIN' ? '/activity' : undefined} />
        </div>
      </div>
    </>
  )
}
