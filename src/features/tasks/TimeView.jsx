import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Clock3, Trash2, Timer, User, Wallet } from 'lucide-react'
import Card, { StatCard } from '../../components/ui/Card'
import Avatar from '../../components/ui/Avatar'
import { Pill } from '../../components/ui/Badges'
import { EmptyState } from '../../components/ui/Feedback'
import TimeLogForm from './TimeLogForm'
import TaskDetailHost, { openTaskParams } from './TaskDetailHost'
import { useCan, useCurrentUser, useVisibleTasks } from '../../store/selectors'
import { useProjectsStore } from '../../store/projectsStore'
import { useTasksStore } from '../../store/tasksStore'
import { useUiStore } from '../../store/uiStore'
import { ACTIONS } from '../../lib/permissions'
import { formatDuration } from '../../lib/taskRules'
import { sumHours } from '../../lib/metrics'
import { shortDate } from '../../lib/format'

/** Time tab: log hours, see the project total, per-task totals and the log history. Hours only — no billing. */
export default function TimeView({ project }) {
  const me = useCurrentUser()
  const users = useProjectsStore((s) => s.users)
  const tasks = useVisibleTasks().filter((t) => t.project_id === project.id)
  const allLogs = useTasksStore((s) => s.timeLogs)
  const removeTimeLog = useTasksStore((s) => s.removeTimeLog)
  const push = useUiStore((s) => s.pushToast)
  const canReport = useCan(ACTIONS.VIEW_BILLABLE_REPORTS)
  const [, setParams] = useSearchParams()
  const [taskFilter, setTaskFilter] = useState('')
  const archived = project.status === 'ARCHIVED'

  const taskById = useMemo(() => Object.fromEntries(tasks.map((t) => [t.id, t])), [tasks])
  const logs = useMemo(() => allLogs.filter((l) => taskById[l.task_id]).sort((a, b) => b.logged_at.localeCompare(a.logged_at)), [allLogs, taskById])
  const shown = taskFilter ? logs.filter((l) => l.task_id === taskFilter) : logs
  const perTask = useMemo(() => tasks.map((t) => ({ t, h: sumHours(logs.filter((l) => l.task_id === t.id)) })).filter((x) => x.h > 0).sort((a, b) => b.h - a.h), [tasks, logs])
  const total = sumHours(logs)

  return (
    <>
      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3"><StatCard label="Project total" value={formatDuration(total)} icon={Clock3} hint={`${logs.length} entr${logs.length === 1 ? 'y' : 'ies'}`} /></div>
        <div className="col-6 col-lg-3"><StatCard label="My hours" value={formatDuration(sumHours(logs.filter((l) => l.user_id === me.id)))} icon={User} tone="info" hint="Logged by you" /></div>
        {canReport && <div className="col-6 col-lg-3"><StatCard label="Billable" value={formatDuration(sumHours(logs, { billable: true }))} icon={Wallet} tone="success" hint="Hours only, no amounts" /></div>}
        {canReport && <div className="col-6 col-lg-3"><StatCard label="Non-billable" value={formatDuration(sumHours(logs, { billable: false }))} icon={Timer} tone="violet" hint="Internal / unbilled" /></div>}
      </div>

      <Card title="Log time" subtitle="Add hours against any task in this project" className="mb-3">
        <TimeLogForm tasks={tasks} disabled={archived} disabledReason="This project is archived, so time can’t be logged. Restore it to continue." />
      </Card>

      <div className="row g-3">
        <div className="col-12 col-xl-4">
          <Card title="Time by task" subtitle="Highest first" flush>
            {perTask.length === 0 ? <EmptyState icon={Clock3} title="Nothing logged yet" description="Log time above and it will be totalled here." /> : perTask.map(({ t, h }) => (
              <button key={t.id} className="ap-row ap-row--link w-100 text-start bg-transparent border-0" onClick={() => openTaskParams(setParams, t.key)}>
                <span className="ap-task__key">{t.key}</span>
                <span className="flex-grow-1 ap-truncate" style={{ color: 'var(--ap-text)' }}>{t.title}</span>
                <b className="tabular">{formatDuration(h)}</b>
              </button>
            ))}
          </Card>
        </div>
        <div className="col-12 col-xl-8">
          <Card
            title="History" subtitle={`${shown.length} entr${shown.length === 1 ? 'y' : 'ies'}`} flush
            action={<select className="form-select form-select-sm" style={{ width: 'auto', maxWidth: 220 }} aria-label="Filter history by task" value={taskFilter} onChange={(e) => setTaskFilter(e.target.value)}><option value="">All tasks</option>{tasks.map((t) => <option key={t.id} value={t.id}>{t.key}</option>)}</select>}
          >
            {shown.length === 0 ? <EmptyState icon={Clock3} title="No time entries" description={taskFilter ? 'No time has been logged on that task.' : 'Entries you log will be listed here, newest first.'} /> : (
              <ul className="ap-mini-list ap-timeline" data-testid="time-history">
                {shown.map((l) => {
                  const u = users.find((x) => x.id === l.user_id)
                  const t = taskById[l.task_id]
                  const mine = l.user_id === me.id
                  return (
                    <li key={l.id}>
                      <Avatar user={u} size={28} />
                      <div className="min-w-0 flex-grow-1">
                        <div className="d-flex align-items-center gap-2 flex-wrap"><b className="tabular">{formatDuration(l.hours_spent)}</b><button className="ap-link-btn ap-task__key" onClick={() => openTaskParams(setParams, t.key)}>{t.key}</button><span className="text-muted-2 ap-truncate">{t.title}</span></div>
                        <div className="text-muted-2">{l.description || '—'}</div>
                        <div className="text-faint" style={{ fontSize: '0.74rem' }}>{u?.name} · {shortDate(l.logged_at)}{canReport && <> · <span>{l.is_billable ? 'Billable' : 'Non-billable'}</span></>}</div>
                      </div>
                      {!archived && (mine || canReport) && <button className="ap-icon-btn" style={{ width: 30, height: 30 }} aria-label={`Remove ${t.key} time entry`} onClick={async () => { const r = await removeTimeLog(l.id); if (!r.ok) push({ title: 'Couldn’t remove entry', body: r.error, tone: 'danger' }); else push({ title: 'Time entry removed', tone: 'info' }) }}><Trash2 size={15} /></button>}
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
      <TaskDetailHost />
    </>
  )
}
