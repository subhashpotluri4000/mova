import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { differenceInCalendarDays } from 'date-fns'
import { Plus, Pencil, Play, CheckCheck, ChevronDown, ChevronUp, Rocket, CalendarDays } from 'lucide-react'
import SprintFormModal from './SprintFormModal'
import TaskDetailHost, { openTaskParams } from './TaskDetailHost'
import { Pill, StatusBadge, PriorityBadge } from '../../components/ui/Badges'
import { ProgressBar, EmptyState } from '../../components/ui/Feedback'
import Avatar from '../../components/ui/Avatar'
import { useCan, useVisibleTasks, useVisibleSprints } from '../../store/selectors'
import { useProjectsStore } from '../../store/projectsStore'
import { useTasksStore } from '../../store/tasksStore'
import { useUiStore } from '../../store/uiStore'
import { ACTIONS } from '../../lib/permissions'
import { completion } from '../../lib/metrics'
import { shortDate } from '../../lib/format'

const STATE_META = { ACTIVE: { label: 'Active', tone: 'success' }, PLANNED: { label: 'Planned', tone: 'info' }, COMPLETED: { label: 'Completed', tone: 'neutral' } }
const ORDER = { ACTIVE: 0, PLANNED: 1, COMPLETED: 2 }

/** Sprints for one project: dates, status, task count, completion %, and the tasks inside each. */
export default function SprintsView({ project }) {
  const sprints = useVisibleSprints().filter((s) => s.project_id === project.id).sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.starts_at.localeCompare(b.starts_at))
  const tasks = useVisibleTasks().filter((t) => t.project_id === project.id)
  const users = useProjectsStore((s) => s.users)
  const updateSprint = useTasksStore((s) => s.updateSprint)
  const push = useUiStore((s) => s.pushToast)
  const canManage = useCan(ACTIONS.MANAGE_TASKS) && project.status === 'ACTIVE'
  const [, setParams] = useSearchParams()
  const [form, setForm] = useState(null) // { sprint? }
  const [open, setOpen] = useState({})

  const transition = async (s, state) => {
    const res = await updateSprint(s.id, { state })
    if (!res.ok) push({ title: 'Couldn’t update the sprint', body: res.error ?? Object.values(res.errors ?? {})[0], tone: 'danger' })
    else push({ title: state === 'ACTIVE' ? 'Sprint started' : 'Sprint completed', body: s.name, tone: 'success' })
  }

  return (
    <>
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
        <div className="text-muted-2">{sprints.length} sprint{sprints.length === 1 ? '' : 's'}</div>
        {canManage && <button className="btn btn-primary d-inline-flex align-items-center gap-2" onClick={() => setForm({})}><Plus size={16} /> New sprint</button>}
      </div>

      {sprints.length === 0 ? (
        <div className="ap-card"><EmptyState icon={Rocket} title="No sprints yet" description="A sprint is a short, time-boxed run of work. Create one to start planning." action={canManage && <button className="btn btn-primary" onClick={() => setForm({})}>Create a sprint</button>} /></div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {sprints.map((s) => {
            const mine = tasks.filter((t) => t.sprint_id === s.id)
            const pct = completion(mine)
            const meta = STATE_META[s.state]
            const left = differenceInCalendarDays(new Date(s.ends_at), new Date())
            const expanded = !!open[s.id]
            return (
              <section key={s.id} className="ap-card ap-sprint" data-sprint={s.name}>
                <div className="ap-card__body">
                  <div className="d-flex align-items-start justify-content-between gap-3 flex-wrap">
                    <div className="min-w-0">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <h3 className="fs-6 mb-0">{s.name}</h3>
                        <Pill tone={meta.tone} dot>{meta.label}</Pill>
                        {s.state === 'ACTIVE' && <Pill tone={left < 0 ? 'danger' : 'info'} icon={CalendarDays}>{left < 0 ? `${-left}d overdue` : left === 0 ? 'Ends today' : `${left}d left`}</Pill>}
                      </div>
                      {s.goal && <div className="text-muted-2 mt-1">{s.goal}</div>}
                      <div className="text-faint mt-1" style={{ fontSize: '0.78rem' }}>{shortDate(s.starts_at)} → {shortDate(s.ends_at)}</div>
                    </div>
                    {canManage && (
                      <div className="d-flex gap-2 flex-wrap">
                        {s.state === 'PLANNED' && <button className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1" onClick={() => transition(s, 'ACTIVE')}><Play size={14} /> Start sprint</button>}
                        {s.state === 'ACTIVE' && <button className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1" onClick={() => transition(s, 'COMPLETED')}><CheckCheck size={14} /> Complete sprint</button>}
                        <button className="btn btn-sm btn-outline-neutral d-inline-flex align-items-center gap-1" onClick={() => setForm({ sprint: s })} aria-label={`Edit ${s.name}`}><Pencil size={14} /> Edit</button>
                      </div>
                    )}
                  </div>
                  <div className="d-flex align-items-center gap-3 mt-3">
                    <div className="flex-grow-1"><ProgressBar value={pct} tone={pct === 100 && mine.length ? 'success' : undefined} /></div>
                    <span className="tabular fw-600" style={{ color: 'var(--ap-text)' }} data-testid="sprint-pct">{pct}%</span>
                    <span className="text-muted-2 tabular" data-testid="sprint-count">{mine.filter((t) => t.status === 'DONE').length}/{mine.length} tasks done</span>
                  </div>
                  <button className="btn btn-ghost btn-sm mt-2 ms-n2 d-inline-flex align-items-center gap-1" onClick={() => setOpen((o) => ({ ...o, [s.id]: !expanded }))} aria-expanded={expanded}>
                    {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />} {expanded ? 'Hide tasks' : `Show tasks (${mine.length})`}
                  </button>
                </div>
                {expanded && (
                  <div className="ap-sprint__tasks">
                    {mine.length === 0 ? <div className="px-3 py-3 text-muted-2">No tasks in this sprint yet. Add some from the Backlog.</div> : mine.map((t) => {
                      const u = users.find((x) => x.id === t.assignee_id)
                      return (
                        <button key={t.id} className="ap-row ap-row--link w-100 text-start bg-transparent border-0" onClick={() => openTaskParams(setParams, t.key)}>
                          <span className="ap-task__key">{t.key}</span>
                          <span className="flex-grow-1 ap-truncate" style={{ color: 'var(--ap-text)' }}>{t.title}</span>
                          <span className="ap-hide-mobile"><PriorityBadge priority={t.priority} /></span>
                          <StatusBadge status={t.status} />
                          {u ? <Avatar user={u} size={24} /> : <span className="ap-task__unassigned" />}
                        </button>
                      )
                    })}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}

      <SprintFormModal open={!!form} onClose={() => setForm(null)} project={project} sprint={form?.sprint} />
      <TaskDetailHost />
    </>
  )
}
