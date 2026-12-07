import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, SearchX } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import Card from '../components/ui/Card'
import { EmptyState } from '../components/ui/Feedback'
import { PriorityBadge, TagBadge } from '../components/ui/Badges'
import TaskFilters from '../features/tasks/TaskFilters'
import TaskDetailHost, { openTaskParams } from '../features/tasks/TaskDetailHost'
import { DueChip } from '../features/tasks/TaskBits'
import { useCurrentUser, useVisibleTasks, useActiveProjects, useCan } from '../store/selectors'
import { useTasksStore } from '../store/tasksStore'
import { useUiStore } from '../store/uiStore'
import { ACTIONS } from '../lib/permissions'
import { TASK_STATUSES } from '../lib/constants'
import { EMPTY_FILTERS, filterTasks, byPriority } from '../lib/taskFilters'

/** Everything assigned to me across my active projects, grouped by status, with a quick status control. */
export default function MyTasksPage() {
  const me = useCurrentUser()
  const projects = useActiveProjects()
  const all = useVisibleTasks()
  const moveTask = useTasksStore((s) => s.moveTask)
  const push = useUiStore((s) => s.pushToast)
  const canMove = useCan(ACTIONS.DRAG_TASKS)
  const [, setParams] = useSearchParams()
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS })
  const [showDone, setShowDone] = useState(false)

  const ids = new Set(projects.map((p) => p.id))
  const mine = useMemo(() => all.filter((t) => t.assignee_id === me.id && ids.has(t.project_id)), [all, me.id, projects]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = filterTasks(mine, { ...filters, assignee: '' }).sort(byPriority)
  const projectOf = (t) => projects.find((p) => p.id === t.project_id)
  const open = mine.filter((t) => t.status !== 'DONE').length

  const change = async (t, status) => {
    const res = await moveTask(t.id, status)
    if (!res.ok) push({ title: 'Couldn’t change the status', body: res.error, tone: 'danger' })
    else push({ title: 'Status updated', body: `${t.key} → ${TASK_STATUSES.find((s) => s.value === status).label}`, tone: 'success' })
  }

  return (
    <>
      <PageHeader title="My Tasks" subtitle={`${open} open task${open === 1 ? '' : 's'} assigned to you across ${projects.length} active project${projects.length === 1 ? '' : 's'}.`} />
      <TaskFilters value={filters} onChange={setFilters} projects={projects} showAssignee={false} />
      <div className="form-check form-switch mb-3">
        <input className="form-check-input" type="checkbox" role="switch" id="show-done" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />
        <label className="form-check-label" htmlFor="show-done">Show completed tasks</label>
      </div>

      {mine.length === 0 ? (
        <div className="ap-card"><EmptyState icon={CheckCircle2} title="You’re clear" description="Nothing is assigned to you right now." /></div>
      ) : rows.length === 0 ? (
        <div className="ap-card"><EmptyState icon={SearchX} title="No tasks match" description="Try a different search or clear the filters." action={<button className="btn btn-outline-neutral" onClick={() => setFilters({ ...EMPTY_FILTERS })}>Clear filters</button>} /></div>
      ) : (
        <div className="d-flex flex-column gap-3" data-testid="my-tasks">
          {TASK_STATUSES.filter((s) => showDone || s.value !== 'DONE').map((s) => {
            const list = rows.filter((t) => t.status === s.value)
            if (!list.length) return null
            return (
              <Card key={s.value} title={<span className="d-inline-flex align-items-center gap-2"><span className="ap-col__dot" style={{ background: s.color }} />{s.label} <span className="ap-pill">{list.length}</span></span>} flush>
                {list.map((t) => (
                  <div key={t.id} className="ap-bl-row" data-task={t.key}>
                    <div className="ap-bl-row__main">
                      <div className="d-flex align-items-center gap-2 flex-wrap"><span className="ap-task__key">{t.key}</span><button className="ap-bl-row__title" onClick={() => openTaskParams(setParams, t.key)}>{t.title}</button></div>
                      <div className="d-flex align-items-center gap-2 flex-wrap mt-1"><span className="ap-chip"><i style={{ background: projectOf(t)?.color }} />{projectOf(t)?.name}</span><PriorityBadge priority={t.priority} /><TagBadge tag={t.tag} /><DueChip task={t} /></div>
                    </div>
                    {canMove && (
                      <div className="ap-bl-row__actions">
                        <label className="visually-hidden" htmlFor={`st-${t.id}`}>Status for {t.key}</label>
                        <select id={`st-${t.id}`} className="form-select form-select-sm" style={{ width: 150 }} value={t.status} onChange={(e) => change(t, e.target.value)}>
                          {TASK_STATUSES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                        </select>
                      </div>
                    )}
                  </div>
                ))}
              </Card>
            )
          })}
        </div>
      )}
      <TaskDetailHost />
    </>
  )
}
