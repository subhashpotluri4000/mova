import { useMemo, useState } from 'react'
import { Pencil, Trash2, Rocket, FolderKanban, CalendarDays, UserRound, History, Clock3, Eye, Lock, MessageSquareWarning } from 'lucide-react'
import Modal, { ConfirmModal } from '../../components/ui/Modal'
import Avatar from '../../components/ui/Avatar'
import Markdown from '../../components/ui/Markdown'
import { StatusBadge, PriorityBadge, TagBadge, Pill } from '../../components/ui/Badges'
import { EmptyState } from '../../components/ui/Feedback'
import { DueChip } from './TaskBits'
import TaskFormModal from './TaskFormModal'
import TimeLogForm from './TimeLogForm'
import { useProjectsStore } from '../../store/projectsStore'
import { useTasksStore } from '../../store/tasksStore'
import { useUiStore } from '../../store/uiStore'
import { useSessionStore } from '../../store/sessionStore'
import { useCan } from '../../store/selectors'
import { openChangeRequest } from '../../lib/clientPortal'
import { ACTIONS } from '../../lib/permissions'
import { TASK_STATUSES } from '../../lib/constants'
import { projectHasClient, formatDuration } from '../../lib/taskRules'
import { timeAgo, shortDate } from '../../lib/format'
import { sumHours } from '../../lib/metrics'

const Fact = ({ icon: Icon, label, children }) => (
  <div className="ap-fact"><dt><Icon size={13} /> {label}</dt><dd>{children}</dd></div>
)

/**
 * Full task view (staff only). Everything a person needs to work a task lives here: description,
 * facts, status control, time logging and the history of changes.
 */
export default function TaskDetailModal({ task, onClose }) {
  const users = useProjectsStore((s) => s.users)
  const project = useProjectsStore((s) => s.projects.find((p) => p.id === task.project_id))
  const sprint = useTasksStore((s) => s.sprints.find((x) => x.id === task.sprint_id))
  const allLogs = useTasksStore((s) => s.timeLogs)
  const allActivity = useTasksStore((s) => s.activity)
  const moveTask = useTasksStore((s) => s.moveTask)
  const deleteTask = useTasksStore((s) => s.deleteTask)
  const removeTimeLog = useTasksStore((s) => s.removeTimeLog)
  const push = useUiStore((s) => s.pushToast)
  const canManage = useCan(ACTIONS.MANAGE_TASKS)
  const canMove = useCan(ACTIONS.DRAG_TASKS)
  const canLog = useCan(ACTIONS.LOG_TIME)
  const canBillable = useCan(ACTIONS.VIEW_BILLABLE_REPORTS)
  const userId = useSessionStore((s) => s.userId)
  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const archived = project?.status === 'ARCHIVED'
  const assignee = users.find((u) => u.id === task.assignee_id)
  const reporter = users.find((u) => u.id === task.reporter_id)
  const logs = useMemo(() => allLogs.filter((l) => l.task_id === task.id), [allLogs, task.id])
  const changeReq = useMemo(() => openChangeRequest(task, allActivity), [task, allActivity])
  const history = useMemo(() => allActivity.filter((a) => a.task_key === task.key && a.project_id === task.project_id), [allActivity, task.key, task.project_id])
  const logged = sumHours(logs)

  const changeStatus = async (status) => {
    const res = await moveTask(task.id, status)
    if (!res.ok) push({ title: 'Couldn’t change the status', body: res.error, tone: 'danger' })
    else if (!res.unchanged) push({ title: 'Status updated', body: `${task.key} moved to ${TASK_STATUSES.find((s) => s.value === status).label}.`, tone: 'success' })
  }
  const doDelete = async () => {
    const res = await deleteTask(task.id)
    setConfirmDelete(false)
    if (!res.ok) return push({ title: 'Couldn’t delete the task', body: res.error, tone: 'danger' })
    push({ title: 'Task deleted', body: `${task.key} and its time entries were removed.`, tone: 'info' })
    onClose()
  }

  return (
    <>
      <Modal
        open
        onClose={onClose}
        size="lg"
        title={`${task.key} · ${task.title}`}
        subtitle={project ? `${project.name}${archived ? ' · archived (read-only)' : ''}` : undefined}
        footer={canManage && !archived ? (
          <>
            <button type="button" className="btn btn-outline-danger d-inline-flex align-items-center gap-2 me-auto" onClick={() => setConfirmDelete(true)}><Trash2 size={15} /> Delete</button>
            <button type="button" className="btn btn-primary d-inline-flex align-items-center gap-2" onClick={() => setEditOpen(true)}><Pencil size={15} /> Edit task</button>
          </>
        ) : null}
      >
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3" data-testid="task-badges">
          <StatusBadge status={task.status} /><PriorityBadge priority={task.priority} /><TagBadge tag={task.tag} />
          {projectHasClient(project) && (task.is_visible_to_client ? <Pill tone="success" icon={Eye}>Visible to client</Pill> : <Pill icon={Lock}>Internal only</Pill>)}
          {canMove && !archived && (
            <label className="d-inline-flex align-items-center gap-2 ms-auto mb-0">
              <span className="text-muted-2">Status</span>
              <select className="form-select form-select-sm" style={{ width: 150 }} value={task.status} onChange={(e) => changeStatus(e.target.value)} aria-label="Change status">
                {TASK_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
          )}
        </div>

        <div className="row g-4">
          <div className="col-12 col-lg-7 d-flex flex-column gap-4">
            <section>
              <h3 className="ap-sec-title">Description</h3>
              {task.description?.trim() ? <Markdown source={task.description} /> : <p className="text-muted-2 mb-0">No description yet.</p>}
            </section>
            {task.is_visible_to_client && projectHasClient(project) && (
              <section>
                <h3 className="ap-sec-title d-flex align-items-center gap-2"><Eye size={15} /> What the client sees</h3>
                <p className="mb-0" style={{ color: 'var(--ap-text-2)', whiteSpace: 'pre-wrap' }} data-testid="client-description">{task.client_description?.trim() || 'No client-facing description yet. Add one with Edit.'}</p>
              </section>
            )}

            <section>
              <h3 className="ap-sec-title d-flex align-items-center gap-2"><Clock3 size={15} /> Time logged <span className="ap-pill ms-1">{formatDuration(logged)}</span></h3>
              {canLog && <TimeLogForm tasks={[task]} fixedTaskId={task.id} disabled={archived} disabledReason="Time can’t be logged on an archived project." />}
              {logs.length === 0 ? <p className="text-muted-2 mt-2 mb-0">No time logged against this task yet.</p> : (
                <ul className="ap-mini-list mt-3" data-testid="task-timelogs">
                  {logs.map((l) => {
                    const u = users.find((x) => x.id === l.user_id)
                    return (
                      <li key={l.id}>
                        <Avatar user={u} size={24} />
                        <div className="min-w-0 flex-grow-1">
                          <div><b>{formatDuration(l.hours_spent)}</b> <span className="text-muted-2">· {u?.name.split(' ')[0]}</span>{canBillable && <span className="ms-2"><Pill tone={l.is_billable ? 'success' : 'neutral'}>{l.is_billable ? 'Billable' : 'Non-billable'}</Pill></span>}</div>
                          <div className="text-muted-2 ap-truncate">{l.description || '—'}</div>
                        </div>
                        <span className="text-faint" style={{ fontSize: '0.74rem' }}>{timeAgo(l.logged_at)}</span>
                        {canLog && !archived && (l.user_id === userId || canBillable) && (
                          <button className="ap-icon-btn" style={{ width: 28, height: 28 }} aria-label="Remove time entry" onClick={async () => { const r = await removeTimeLog(l.id); if (!r.ok) push({ title: 'Couldn’t remove entry', body: r.error, tone: 'danger' }) }}><Trash2 size={14} /></button>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>

          <div className="col-12 col-lg-5 d-flex flex-column gap-4">
            <dl className="ap-facts mb-0">
              <Fact icon={FolderKanban} label="Project">{project?.name}</Fact>
              <Fact icon={UserRound} label="Assignee">{assignee ? <span className="d-inline-flex align-items-center gap-2"><Avatar user={assignee} size={22} />{assignee.name}</span> : <span className="text-muted-2">Unassigned</span>}</Fact>
              <Fact icon={CalendarDays} label="Due date">{task.due_date ? <DueChip task={task} /> : <span className="text-muted-2">None</span>}</Fact>
              <Fact icon={Rocket} label="Sprint">{sprint ? sprint.name : <span className="text-muted-2">Not in a sprint</span>}</Fact>
              <Fact icon={UserRound} label="Reporter">{reporter?.name ?? '—'}</Fact>
              <Fact icon={CalendarDays} label="Created">{shortDate(task.created_at)}</Fact>
            </dl>

            {changeReq && (
              <div className="ap-callout ap-callout--warning" data-testid="client-feedback-callout">
                <div className="fw-600 d-flex align-items-center gap-2 mb-1"><MessageSquareWarning size={15} /> Client requested changes <span className="text-faint fw-normal" style={{ fontSize: '0.76rem' }}>{timeAgo(changeReq.at)}</span></div>
                <div style={{ whiteSpace: 'pre-wrap' }}>{changeReq.detail}</div>
              </div>
            )}

            <section>
              <h3 className="ap-sec-title d-flex align-items-center gap-2"><History size={15} /> History</h3>
              {history.length === 0 ? <EmptyState title="No history yet" description="Changes to this task will be listed here." /> : (
                <ul className="ap-mini-list ap-history" data-testid="task-history">
                  {history.slice(0, 30).map((a) => {
                    const u = users.find((x) => x.id === a.actor_id)
                    return (
                      <li key={a.id}>
                        <Avatar user={u} size={22} />
                        <div className="min-w-0 flex-grow-1"><b>{u?.name.split(' ')[0]}</b> {a.text}{u?.role === 'CLIENT' && a.kind ? <Pill tone={a.kind === 'APPROVED' ? 'success' : 'warning'} className="ms-1">Client</Pill> : null}{a.detail && <blockquote className="ap-feed__quote" data-testid="history-feedback">{a.detail}</blockquote>}<div className="text-faint" style={{ fontSize: '0.74rem' }}>{timeAgo(a.at)}</div></div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      </Modal>

      {canManage && <TaskFormModal open={editOpen} onClose={() => setEditOpen(false)} task={task} projects={project ? [project] : []} />}
      <ConfirmModal open={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={doDelete} title={`Delete ${task.key}?`} confirmLabel="Delete task" tone="danger">
        This removes the task and the time logged against it. Its history entries stay in the project activity. This can’t be undone (except by resetting the demo data).
      </ConfirmModal>
    </>
  )
}
