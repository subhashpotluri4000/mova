import { useMemo, useState } from 'react'
import { Clock3, Wallet, Timer, FolderKanban } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import Card, { StatCard } from '../components/ui/Card'
import Avatar from '../components/ui/Avatar'
import { EmptyState, ProgressBar } from '../components/ui/Feedback'
import { Pill } from '../components/ui/Badges'
import { useVisibleProjects, useVisibleTasks } from '../store/selectors'
import { useProjectsStore } from '../store/projectsStore'
import { useTasksStore } from '../store/tasksStore'
import { sumHours, withinDays } from '../lib/metrics'
import { formatDuration } from '../lib/taskRules'
import { shortDate } from '../lib/format'

const RANGES = [{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: 'all', label: 'All time' }]

/** Admin-only hours report: billable vs non-billable by project and by person. Hours only — no rates, invoices or payments. */
export default function TimeReportsPage() {
  const projects = useVisibleProjects()
  const tasks = useVisibleTasks()
  const users = useProjectsStore((s) => s.users)
  const logsAll = useTasksStore((s) => s.timeLogs)
  const [range, setRange] = useState('30')
  const [projectId, setProjectId] = useState('')

  const taskById = useMemo(() => Object.fromEntries(tasks.map((t) => [t.id, t])), [tasks])
  const logs = useMemo(() => logsAll.filter((l) => {
    const t = taskById[l.task_id]
    return t && (!projectId || t.project_id === projectId) && (range === 'all' || withinDays(l.logged_at, Number(range)))
  }).sort((a, b) => b.logged_at.localeCompare(a.logged_at)), [logsAll, taskById, range, projectId])

  const total = sumHours(logs)
  const byProject = projects.map((p) => { const l = logs.filter((x) => taskById[x.task_id].project_id === p.id); return { p, h: sumHours(l), b: sumHours(l, { billable: true }) } }).filter((x) => x.h > 0).sort((a, b) => b.h - a.h)
  const byPerson = users.map((u) => { const l = logs.filter((x) => x.user_id === u.id); return { u, h: sumHours(l), b: sumHours(l, { billable: true }) } }).filter((x) => x.h > 0).sort((a, b) => b.h - a.h)

  return (
    <>
      <PageHeader title="Time Reports" subtitle="Billable and non-billable hours across your projects. Hours only — no rates, invoices or payments." />
      <div className="ap-filters">
        <select className="form-select" aria-label="Date range" value={range} onChange={(e) => setRange(e.target.value)}>{RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</select>
        <select className="form-select" aria-label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)}><option value="">All projects</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </div>
      <div className="row g-3 mb-3" data-testid="report-stats">
        <div className="col-6 col-xl-3"><StatCard label="Total logged" value={formatDuration(total)} icon={Clock3} hint={`${logs.length} entries`} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Billable" value={formatDuration(sumHours(logs, { billable: true }))} icon={Wallet} tone="success" hint={total ? `${Math.round((sumHours(logs, { billable: true }) / total) * 100)}% of hours` : '—'} /></div>
        <div className="col-6 col-xl-3"><StatCard label="Non-billable" value={formatDuration(sumHours(logs, { billable: false }))} icon={Timer} tone="violet" hint="Internal / unbilled" /></div>
        <div className="col-6 col-xl-3"><StatCard label="Projects with time" value={byProject.length} icon={FolderKanban} tone="info" hint="In this range" /></div>
      </div>
      {logs.length === 0 ? <div className="ap-card"><EmptyState icon={Clock3} title="No time logged in this range" description="Try a longer range or a different project." /></div> : (
        <div className="row g-3">
          <div className="col-12 col-xl-6"><Card title="By project" flush>{byProject.map(({ p, h, b }) => (
            <div key={p.id} className="ap-row"><div className="ap-proj-mark" style={{ background: p.color }}>{p.key}</div><div className="flex-grow-1 min-w-0"><div className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{p.name}</div><ProgressBar value={Math.round((h / (byProject[0].h || 1)) * 100)} /></div><div className="text-end"><b className="tabular">{formatDuration(h)}</b><div className="text-faint" style={{ fontSize: '0.74rem' }}>{formatDuration(b)} billable</div></div></div>
          ))}</Card></div>
          <div className="col-12 col-xl-6"><Card title="By person" flush>{byPerson.map(({ u, h, b }) => (
            <div key={u.id} className="ap-row"><Avatar user={u} size={34} /><div className="flex-grow-1 min-w-0"><div className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{u.name}</div><div className="text-muted-2">{u.title}</div></div><div className="text-end"><b className="tabular">{formatDuration(h)}</b><div className="text-faint" style={{ fontSize: '0.74rem' }}>{formatDuration(b)} billable</div></div></div>
          ))}</Card></div>
          <div className="col-12"><Card title="Recent entries" subtitle="Newest first" flush>
            <ul className="ap-mini-list ap-timeline">{logs.slice(0, 15).map((l) => { const t = taskById[l.task_id]; const u = users.find((x) => x.id === l.user_id); return (
              <li key={l.id}><Avatar user={u} size={28} /><div className="min-w-0 flex-grow-1"><div className="d-flex gap-2 flex-wrap align-items-center"><b className="tabular">{formatDuration(l.hours_spent)}</b><span className="ap-task__key">{t.key}</span><span className="text-muted-2 ap-truncate">{t.title}</span></div><div className="text-muted-2">{l.description || '—'}</div></div><Pill tone={l.is_billable ? 'success' : 'neutral'}>{l.is_billable ? 'Billable' : 'Non-billable'}</Pill><span className="text-faint ap-hide-mobile" style={{ fontSize: '0.76rem' }}>{shortDate(l.logged_at)}</span></li>) })}</ul>
          </Card></div>
        </div>
      )}
    </>
  )
}
