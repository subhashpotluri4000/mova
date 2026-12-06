import { Link } from 'react-router-dom'
import { FolderKanban, Percent, FileCheck2, Hourglass, CircleCheckBig, Filter, Table2, CheckCircle2 } from 'lucide-react'
import PageHeader from '../../components/ui/PageHeader'
import Card, { StatCard } from '../../components/ui/Card'
import { Pill } from '../../components/ui/Badges'
import { ProgressBar, EmptyState } from '../../components/ui/Feedback'
import { PipelineCard } from '../dashboard/DashboardWidgets'
import { PhasePill, ProjectLeadsCard, ClientFeed } from './PortalBits'
import { useScope } from '../../store/selectors'
import { useUiStore } from '../../store/uiStore'
import { completion } from '../../lib/metrics'
import { greeting } from '../../lib/format'

function ProjectProgressRow({ project, tasks }) {
  const mine = tasks.filter((t) => t.project_id === project.id)
  const pct = completion(mine)
  const review = mine.filter((t) => t.status === 'UAT').length
  return (
    <Link to={`/portal/${project.slug}`} className="ap-row ap-row--link" data-testid="client-project-row">
      <div className="ap-proj-mark" style={{ background: project.color }}>{project.key}</div>
      <div className="flex-grow-1 min-w-0">
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{project.name}</span>
          {review > 0 && <Pill tone="warning">{review} to review</Pill>}
        </div>
        <div className="d-flex align-items-center gap-2 mt-2">
          <div className="flex-grow-1"><ProgressBar value={pct} tone={pct === 100 ? 'success' : undefined} /></div>
          <span className="tabular text-muted-2" style={{ width: 38, textAlign: 'right' }}>{pct}%</span>
        </div>
      </div>
    </Link>
  )
}

/**
 * The client's own dashboard. Everything here comes from useScope(), which only contains this client's
 * projects and their client-visible tasks and activity — no internal counts, no internal activity.
 */
export default function ClientDashboard() {
  const { user, projects, tasks, activity, activeProject } = useScope()
  const openMatrix = useUiStore((s) => s.openMatrix)
  const count = (...statuses) => tasks.filter((t) => statuses.includes(t.status)).length
  const review = tasks.filter((t) => t.status === 'UAT')
  const pct = completion(tasks)

  const stats = [
    { label: 'Active projects', value: projects.filter((p) => p.status === 'ACTIVE').length, icon: FolderKanban, tone: 'primary', hint: projects.length === 1 ? projects[0].name : 'Projects we’re delivering for you' },
    { label: 'Overall completion', value: `${pct}%`, icon: Percent, tone: 'violet', hint: 'Across deliverables shared with you' },
    { label: 'In progress', value: count('IN_PROGRESS', 'CODE_REVIEW'), icon: Hourglass, tone: 'info', hint: 'Being built right now' },
    { label: 'Awaiting your review', value: review.length, icon: FileCheck2, tone: 'warning', hint: review.length ? 'Needs your decision' : 'Nothing waiting' },
    { label: 'Approved', value: count('DONE'), icon: CircleCheckBig, tone: 'success', hint: 'Delivered and signed off' },
  ]

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.name.split(' ')[0]}`}
        subtitle="Here’s the latest on the work we’re delivering for you."
        actions={
          <>
            <Pill tone="warning" icon={Filter}>Scoped view</Pill>
            {activeProject && <Pill tone="primary">Project: {activeProject.name}</Pill>}
            <button className="btn btn-outline-neutral d-inline-flex align-items-center gap-2" onClick={openMatrix}><Table2 size={16} /> Access matrix</button>
          </>
        }
      />

      <div className="row row-cols-2 row-cols-lg-3 row-cols-xl-5 g-3 mb-3" data-testid="client-stats">
        {stats.map((s) => <div key={s.label} className="col"><StatCard {...s} /></div>)}
      </div>

      <div className="row g-3">
        <div className="col-12 col-xl-8 d-flex flex-column gap-3">
          <Card title="Needs your review" subtitle="Approve these or ask for changes" flush>
            {review.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="Nothing to review" description="When a deliverable is ready for your approval it will appear here." />
            ) : review.map((t) => {
              const p = projects.find((x) => x.id === t.project_id)
              return (
                <Link key={t.id} to={`/portal/${p.slug}?task=${t.key}`} className="ap-row ap-row--link" data-testid="review-row">
                  <div className="flex-grow-1 min-w-0">
                    <div className="ap-truncate fw-600" style={{ color: 'var(--ap-text)' }}>{t.title}</div>
                    <div className="text-muted-2 ap-truncate" style={{ fontSize: '0.8rem' }}>{p.name}</div>
                  </div>
                  <span className="ap-hide-mobile"><PhasePill status={t.status} /></span>
                  <span className="btn btn-sm btn-primary flex-shrink-0">Review</span>
                </Link>
              )
            })}
          </Card>
          <PipelineCard tasks={tasks} isClient />
          <Card title="Your projects" subtitle="Progress on work shared with you" flush>
            {projects.length === 0 ? <EmptyState title="No projects yet" description="Projects you’re added to will appear here." /> : projects.map((p) => <ProjectProgressRow key={p.id} project={p} tasks={tasks} />)}
          </Card>
        </div>
        <div className="col-12 col-xl-4 d-flex flex-column gap-3">
          <ProjectLeadsCard projects={projects} />
          <Card title="Recent activity" subtitle="Updates on your deliverables" flush><ClientFeed activity={activity} limit={8} /></Card>
        </div>
      </div>
    </>
  )
}

