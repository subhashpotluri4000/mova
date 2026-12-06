import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, Eye, FileCheck2, Hourglass, CircleCheckBig, Percent } from 'lucide-react'
import ProjectHeader, { ProjectCrumbs } from '../projects/ProjectHeader'
import { StatCard } from '../../components/ui/Card'
import { Tabs, ProgressBar, EmptyState } from '../../components/ui/Feedback'
import { ClientTaskHost } from './ClientTaskModal'
import { DueChip } from '../tasks/TaskBits'
import { useTasksStore } from '../../store/tasksStore'
import { useCurrentUser } from '../../store/selectors'
import { CLIENT_PHASES, CLIENT_PHASE_HELP, toClientPhase } from '../../lib/constants'
import { ROLES } from '../../lib/permissions'
import { completion } from '../../lib/metrics'

function DeliverableCard({ task, onOpen }) {
  const phase = toClientPhase(task.status)
  return (
    <article className={`ap-pcard ${phase === 'READY_FOR_REVIEW' ? 'is-review' : ''}`} data-task={task.key} data-phase={phase}>
      <button type="button" className="ap-pcard__main" onClick={() => onOpen(task.key)} aria-label={`Open ${task.title}`}>
        <span className="ap-pcard__title">{task.title}</span>
        {task.client_description && <span className="ap-pcard__desc">{task.client_description}</span>}
        <span className="d-flex align-items-center gap-2 flex-wrap mt-2">
          <span className="ap-task__key">{task.key}</span>
          {phase !== 'APPROVED' && task.due_date && <DueChip task={task} />}
        </span>
      </button>
      {phase === 'READY_FOR_REVIEW' && <button type="button" className="btn btn-sm btn-primary ap-pcard__cta" onClick={() => onOpen(task.key)}>Review</button>}
    </article>
  )
}

/**
 * /portal/:slug — the client's four-stage board for ONE project.
 * Shows only client-visible tasks. Admin/Developer can open it as a read-only preview of what the client sees.
 */
export default function ClientPortalPage({ project }) {
  const me = useCurrentUser()
  const allTasks = useTasksStore((s) => s.tasks)
  const [, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [phaseTab, setPhaseTab] = useState('READY_FOR_REVIEW')
  const preview = me.role !== ROLES.CLIENT

  const tasks = useMemo(() => allTasks.filter((t) => t.project_id === project.id && t.is_visible_to_client), [allTasks, project.id])
  const shown = useMemo(() => tasks.filter((t) => !q.trim() || t.title.toLowerCase().includes(q.trim().toLowerCase())), [tasks, q])
  const open = (key) => setParams((prev) => { const n = new URLSearchParams(prev); n.set('task', key); return n })
  const count = (phase) => shown.filter((t) => toClientPhase(t.status) === phase).length
  const pct = completion(tasks)
  const review = tasks.filter((t) => t.status === 'UAT').length

  return (
    <>
      <ProjectCrumbs project={project} label="Client Portal" />
      <ProjectHeader project={project} />

      {preview && (
        <div className="ap-banner" role="status">
          <Eye size={18} />
          <div className="ap-banner__text"><b>Client view preview.</b> This is exactly what {project.client ?? 'the client'} sees. Internal-only tasks never appear here.</div>
        </div>
      )}

      <div className="row row-cols-2 row-cols-lg-4 g-3 mb-3">
        <div className="col"><StatCard label="Overall progress" value={`${pct}%`} icon={Percent} hint={`${tasks.filter((t) => t.status === 'DONE').length} of ${tasks.length} approved`} /></div>
        <div className="col"><StatCard label="In progress" value={tasks.filter((t) => t.status === 'IN_PROGRESS' || t.status === 'CODE_REVIEW').length} icon={Hourglass} tone="info" hint="Being built right now" /></div>
        <div className="col"><StatCard label="Ready for review" value={review} icon={FileCheck2} tone="warning" hint={review ? 'Waiting for you' : 'Nothing waiting'} /></div>
        <div className="col"><StatCard label="Approved" value={tasks.filter((t) => t.status === 'DONE').length} icon={CircleCheckBig} tone="success" hint="Signed off" /></div>
      </div>
      <div className="mb-3"><ProgressBar value={pct} tone={pct === 100 ? 'success' : undefined} /></div>

      <div className="ap-filters mb-3">
        <div className="ap-filters__search">
          <Search size={16} />
          <input className="form-control" placeholder="Search deliverables…" aria-label="Search deliverables" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {tasks.length === 0 ? (
        <div className="ap-card"><EmptyState icon={FileCheck2} title="No deliverables shared yet" description="When your team shares a deliverable with you, it will appear here." /></div>
      ) : (
        <>
          <div className="ap-pboard-tabs">
            <Tabs value={phaseTab} onChange={setPhaseTab} tabs={CLIENT_PHASES.map((p) => ({ value: p.value, label: p.label, count: count(p.value) }))} />
          </div>
          <div className="ap-pboard" data-testid="portal-board">
            {CLIENT_PHASES.map((p) => {
              const items = shown.filter((t) => toClientPhase(t.status) === p.value)
              return (
                <section key={p.value} className={`ap-pcol ${phaseTab === p.value ? 'is-active' : ''}`} data-phase={p.value} aria-label={p.label}>
                  <header className="ap-pcol__head">
                    <span className="ap-pcol__dot" style={{ background: p.color }} />
                    <h3>{p.label}</h3>
                    <span className="ap-pill" data-testid={`pcount-${p.value}`}>{items.length}</span>
                  </header>
                  <p className="ap-pcol__help">{CLIENT_PHASE_HELP[p.value]}</p>
                  <div className="ap-pcol__body">
                    {items.length === 0 ? <div className="ap-pcol__empty">{q ? 'No matches' : 'Nothing here'}</div> : items.map((t) => <DeliverableCard key={t.id} task={t} onOpen={open} />)}
                  </div>
                </section>
              )
            })}
          </div>
        </>
      )}

      <ClientTaskHost project={project} tasks={tasks} />
    </>
  )
}

