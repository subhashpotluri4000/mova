import { Link } from 'react-router-dom'
import { differenceInCalendarDays } from 'date-fns'
import { Building2, CalendarDays, FileCheck2, ArrowRight } from 'lucide-react'
import Card from '../../components/ui/Card'
import CountUp from '../../components/ui/CountUp'
import { ProjectStatusBadge } from '../../components/ui/Badges'
import { ProgressBar } from '../../components/ui/Feedback'
import ProjectHeader, { ProjectCrumbs } from '../projects/ProjectHeader'
import { ClientTeamCard, ClientFeed } from './PortalBits'
import { useProjectMembers, useVisibleTasks, useVisibleActivity } from '../../store/selectors'
import { CLIENT_PHASES, CLIENT_PHASE_HELP, toClientPhase } from '../../lib/constants'
import { completion } from '../../lib/metrics'
import { shortDate } from '../../lib/format'

/** The client-facing project overview: plain language, four stages, the Project Lead only. */
export default function ClientProjectOverview({ project }) {
  const members = useProjectMembers(project.id)
  const tasks = useVisibleTasks().filter((t) => t.project_id === project.id)
  const activity = useVisibleActivity().filter((a) => a.project_id === project.id)
  const pct = completion(tasks)
  const review = tasks.filter((t) => t.status === 'UAT')
  const days = differenceInCalendarDays(new Date(), new Date(project.created_at))

  return (
    <>
      <ProjectCrumbs project={project} label="Overview" />
      <ProjectHeader project={project} />

      {review.length > 0 && project.status === 'ACTIVE' && (
        <div className="ap-banner ap-banner--action" role="status" data-testid="review-banner">
          <FileCheck2 size={18} />
          <div className="ap-banner__text"><b>{review.length} deliverable{review.length === 1 ? ' is' : 's are'} waiting for your review.</b> Approve them or ask for changes.</div>
          <Link to={`/portal/${project.slug}`} className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1">Review now <ArrowRight size={14} /></Link>
        </div>
      )}

      <div className="row g-3">
        <div className="col-12 col-xl-8 d-flex flex-column gap-3">
          <Card title="About this project">
            <p className="mb-4" style={{ color: 'var(--ap-text-2)', fontSize: '0.95rem' }}>{project.description}</p>
            <dl className="ap-kv row row-cols-2 row-cols-md-4 g-0 mb-0">
              <div className="col"><dt>Status</dt><dd><ProjectStatusBadge status={project.status} /></dd></div>
              <div className="col"><dt>Company</dt><dd className="d-flex align-items-center gap-1"><Building2 size={13} />{project.client}</dd></div>
              <div className="col"><dt>Started</dt><dd className="d-flex align-items-center gap-1"><CalendarDays size={13} />{shortDate(project.created_at)}</dd></div>
              <div className="col"><dt>Timeline</dt><dd>{days} days in</dd></div>
            </dl>
          </Card>

          <Card title="Overall progress" subtitle="Based on the deliverables shared with you">
            <div className="d-flex align-items-end justify-content-between mb-2" data-testid="client-progress">
              <span className="ap-stat__value"><CountUp value={`${pct}%`} /></span>
              <span className="text-muted-2">{tasks.filter((t) => t.status === 'DONE').length} of {tasks.length} approved</span>
            </div>
            <ProgressBar value={pct} tone={pct === 100 ? 'success' : undefined} />
          </Card>

          <Card title="Deliverables" subtitle="Where each one is right now" action={<Link to={`/portal/${project.slug}`} className="btn btn-ghost btn-sm">Open board</Link>}>
            <div className="row g-3" data-testid="stage-overview">
              {CLIENT_PHASES.map((p) => {
                const items = tasks.filter((t) => toClientPhase(t.status) === p.value)
                return (
                  <div key={p.value} className="col-12 col-md-6">
                    <div className="ap-stage" data-stage={p.value}>
                      <div className="d-flex align-items-center gap-2 mb-1"><span className="ap-pcol__dot" style={{ background: p.color }} /><b>{p.label}</b><span className="ap-pill ms-auto">{items.length}</span></div>
                      <div className="text-muted-2 mb-2" style={{ fontSize: '0.78rem' }}>{CLIENT_PHASE_HELP[p.value]}</div>
                      {items.length === 0 ? <div className="text-faint" style={{ fontSize: '0.8rem' }}>Nothing here</div> : (
                        <ul className="ap-mini-list">
                          {items.slice(0, 3).map((t) => (
                            <li key={t.id}><Link className="ap-truncate flex-grow-1" to={`/portal/${project.slug}?task=${t.key}`} style={{ color: 'var(--ap-text)' }}>{t.title}</Link></li>
                          ))}
                          {items.length > 3 && <li className="text-faint" style={{ fontSize: '0.78rem' }}>+{items.length - 3} more</li>}
                        </ul>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>

        <div className="col-12 col-xl-4 d-flex flex-column gap-3">
          <ClientTeamCard members={members} />
          <Card title="Recent updates" subtitle="What’s new on this project" flush><ClientFeed activity={activity} limit={8} /></Card>
        </div>
      </div>
    </>
  )
}

