import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, KanbanSquare, SearchX, Info } from 'lucide-react'
import TaskCard from './TaskCard'
import TaskFilters from './TaskFilters'
import TaskFormModal from './TaskFormModal'
import TaskDetailHost, { openTaskParams } from './TaskDetailHost'
import { EmptyState } from '../../components/ui/Feedback'
import { Can } from '../../components/guards/guards'
import { useCan, useCurrentUser, useVisibleTasks, useVisibleSprints, useProjectMembers, useOpenChangeRequests } from '../../store/selectors'
import { useTasksStore } from '../../store/tasksStore'
import { useUiStore } from '../../store/uiStore'
import { ACTIONS } from '../../lib/permissions'
import { EMPTY_FILTERS, filterTasks, columnsFor, hasFilters } from '../../lib/taskFilters'
import { projectHasClient } from '../../lib/taskRules'
import { sumHours } from '../../lib/metrics'
import { TASK_STATUSES } from '../../lib/constants'

/** Kanban board for one project: five columns, drag-and-drop, a Move menu on every card, filters and counts. */
export default function BoardView({ project }) {
  const me = useCurrentUser()
  const members = useProjectMembers(project.id)
  const tasks = useVisibleTasks().filter((t) => t.project_id === project.id)
  const sprints = useVisibleSprints().filter((s) => s.project_id === project.id)
  const timeLogs = useTasksStore((s) => s.timeLogs)
  const moveTask = useTasksStore((s) => s.moveTask)
  const push = useUiStore((s) => s.pushToast)
  const canDrag = useCan(ACTIONS.DRAG_TASKS) && project.status === 'ACTIVE'
  const [, setParams] = useSearchParams()
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS })
  const [dragId, setDragId] = useState(null)
  const [overCol, setOverCol] = useState(null)
  const [landedId, setLandedId] = useState(null) // the card that just moved plays a short 'settle' animation
  const [create, setCreate] = useState(null) // status preset or null

  const changeReqs = useOpenChangeRequests()
  const usersById = useMemo(() => Object.fromEntries(members.map((m) => [m.user.id, m.user])), [members])
  const visible = useMemo(() => filterTasks(tasks, filters, sprints), [tasks, filters, sprints])
  const columns = columnsFor(visible)
  const hoursBy = useMemo(() => {
    const m = {}
    timeLogs.forEach((l) => { m[l.task_id] = (m[l.task_id] ?? 0) + l.hours_spent })
    return m
  }, [timeLogs])

  const move = async (task, status) => {
    const res = await moveTask(task.id, status)
    if (!res.ok) push({ title: 'Couldn’t move the task', body: res.error, tone: 'danger' })
    else if (!res.unchanged) {
      setLandedId(task.id); setTimeout(() => setLandedId((cur) => (cur === task.id ? null : cur)), 700)
      push({ title: 'Task moved', body: `${task.key} → ${TASK_STATUSES.find((s) => s.value === status).label}`, tone: 'success' })
    }
  }
  const onDrop = (e, status) => {
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain') || dragId
    setDragId(null); setOverCol(null)
    const task = tasks.find((t) => t.id === id)
    if (task && canDrag) move(task, status)
  }

  return (
    <>
      <TaskFilters value={filters} onChange={setFilters} assignees={members.map((m) => m.user).filter((u) => u.role !== 'CLIENT')} sprints={sprints} meId={me.id} />
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
        <div className="text-muted-2" aria-live="polite">{hasFilters(filters) ? `${visible.length} of ${tasks.length} tasks match` : `${tasks.length} task${tasks.length === 1 ? '' : 's'}`}</div>
        <Can action={ACTIONS.MANAGE_TASKS}>
          {project.status === 'ACTIVE' && <button className="btn btn-primary d-inline-flex align-items-center gap-2" onClick={() => setCreate('BACKLOG')}><Plus size={16} /> New task</button>}
        </Can>
      </div>

      {tasks.length === 0 ? (
        <div className="ap-card"><EmptyState icon={KanbanSquare} title="No tasks yet" description="Create the first task and it will appear in the Backlog column." action={project.status === 'ACTIVE' && <Can action={ACTIONS.MANAGE_TASKS}><button className="btn btn-primary" onClick={() => setCreate('BACKLOG')}>Create a task</button></Can>} /></div>
      ) : (
        <>
          {visible.length === 0 && <div className="ap-card mb-3"><EmptyState icon={SearchX} title="No tasks match your filters" description="Try a different search or clear the filters." action={<button className="btn btn-outline-neutral" onClick={() => setFilters({ ...EMPTY_FILTERS })}>Clear filters</button>} /></div>}
          <div className="ap-board" data-testid="board">
            {columns.map((col) => (
              <section
                key={col.value}
                className={`ap-col ${overCol === col.value ? 'is-over' : ''}`}
                data-col={col.value}
                aria-label={`${col.label}, ${col.tasks.length} tasks`}
                onDragOver={(e) => { if (canDrag) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOverCol(col.value) } }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOverCol(null) }}
                onDrop={(e) => onDrop(e, col.value)}
              >
                <header className="ap-col__head">
                  <span className="ap-col__dot" style={{ background: col.color }} />
                  <h3>{col.label}</h3>
                  <span className="ap-pill" data-testid={`count-${col.value}`}>{col.tasks.length}</span>
                  <Can action={ACTIONS.MANAGE_TASKS}>
                    {project.status === 'ACTIVE' && <button className="ap-icon-btn ms-auto" style={{ width: 28, height: 28 }} aria-label={`Add task to ${col.label}`} onClick={() => setCreate(col.value)}><Plus size={16} /></button>}
                  </Can>
                </header>
                <div className="ap-col__body">
                  {col.tasks.map((t) => (
                    <TaskCard
                      key={t.id} task={t} assignee={usersById[t.assignee_id]} hasClient={projectHasClient(project)} canMove={canDrag}
                      hours={hoursBy[t.id] ?? 0} dragging={dragId === t.id} landed={landedId === t.id} changeRequest={changeReqs.get(t.id)}
                      onOpen={(task) => openTaskParams(setParams, task.key)} onMove={move}
                      onDragStart={(task) => setDragId(task.id)} onDragEnd={() => { setDragId(null); setOverCol(null) }}
                    />
                  ))}
                  {col.tasks.length === 0 && <div className="ap-col__empty">{canDrag ? 'Drop a task here' : 'Nothing here'}</div>}
                </div>
              </section>
            ))}
          </div>
          {canDrag && <p className="text-faint mt-3 mb-0 d-flex align-items-center gap-2" style={{ fontSize: '0.78rem' }}><Info size={13} /> Drag cards between columns, or use the ⋯ menu on a card (works on touch screens and with the keyboard).</p>}
        </>
      )}

      <TaskFormModal open={!!create} onClose={() => setCreate(null)} projects={[project]} defaultProjectId={project.id} defaultStatus={create ?? 'BACKLOG'} />
      <TaskDetailHost />
    </>
  )
}
