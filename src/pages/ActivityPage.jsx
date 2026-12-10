import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Activity, SearchX, X } from 'lucide-react'
import { format, isToday, isYesterday, subDays, startOfDay } from 'date-fns'
import PageHeader from '../components/ui/PageHeader'
import Avatar from '../components/ui/Avatar'
import { EmptyState } from '../components/ui/Feedback'
import { useProjectsStore } from '../store/projectsStore'
import { useVisibleActivity, useVisibleProjects } from '../store/selectors'
import { timeAgo } from '../lib/format'
import { ACTIVITY_TYPES, activityType } from '../lib/activityTypes'

const PERIODS = [
  { value: 'all', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
]
const EMPTY = { q: '', project: '', type: '', person: '', period: 'all' }
const PAGE = 50
const dayLabel = (d) => (isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'EEEE, d MMM yyyy'))

/** Admin only: everything that happened across all projects, with filters. */
export default function ActivityPage() {
  const activity = useVisibleActivity()
  const projects = useVisibleProjects()
  const users = useProjectsStore((s) => s.users)
  const [f, setF] = useState(EMPTY)
  const [shown, setShown] = useState(PAGE)
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setShown(PAGE) }
  const filtered = f.q || f.project || f.type || f.person || f.period !== 'all'

  const byId = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users])
  const projById = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects])
  // people who actually did something, for the person filter
  const actors = useMemo(() => [...new Set(activity.map((a) => a.actor_id))].map((id) => byId[id]).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)), [activity, byId])

  const rows = useMemo(() => {
    const since = f.period === 'today' ? startOfDay(new Date()) : f.period === 'all' ? null : subDays(new Date(), Number(f.period))
    const q = f.q.trim().toLowerCase()
    return [...activity]
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .filter((a) => {
        if (f.project && a.project_id !== f.project) return false
        if (f.type && activityType(a) !== f.type) return false
        if (f.person && a.actor_id !== f.person) return false
        if (since && new Date(a.at) < since) return false
        if (q) {
          const hay = `${byId[a.actor_id]?.name ?? ''} ${a.text ?? ''} ${a.detail ?? ''} ${a.task_key ?? ''} ${projById[a.project_id]?.name ?? ''}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
  }, [activity, f, byId, projById])

  let lastDay = ''
  return (
    <>
      <PageHeader title="Recent activity" subtitle="Everything happening across your projects, newest first." />
      <div className="ap-filters">
        <div className="ap-filters__search"><Search size={16} /><input className="form-control" placeholder="Search activity…" value={f.q} onChange={(e) => set('q', e.target.value)} aria-label="Search activity" /></div>
        <select className="form-select" value={f.project} onChange={(e) => set('project', e.target.value)} aria-label="Filter by project">
          <option value="">All projects</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="form-select" value={f.type} onChange={(e) => set('type', e.target.value)} aria-label="Filter by type">
          <option value="">All types</option>
          {ACTIVITY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <select className="form-select" value={f.person} onChange={(e) => set('person', e.target.value)} aria-label="Filter by person">
          <option value="">Anyone</option>
          {actors.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <select className="form-select" value={f.period} onChange={(e) => set('period', e.target.value)} aria-label="Filter by date">
          {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
        {filtered && <button className="btn btn-ghost btn-sm d-inline-flex align-items-center gap-1" onClick={() => { setF(EMPTY); setShown(PAGE) }}><X size={14} /> Clear filters</button>}
      </div>

      <div className="ap-card" style={{ overflow: 'hidden' }}>
        <div className="ap-card__head"><div className="ap-card__sub">{rows.length} {rows.length === 1 ? 'entry' : 'entries'}{filtered ? ' match your filters' : ''}</div></div>
        {rows.length === 0 ? (
          <EmptyState icon={filtered ? SearchX : Activity} title={filtered ? 'Nothing matches' : 'No activity yet'} description={filtered ? 'Try a different filter, or clear them.' : 'Activity from your projects will show up here.'} />
        ) : (
          <ul className="ap-feed ap-feed--full">
            {rows.slice(0, shown).map((a) => {
              const actor = byId[a.actor_id]
              const p = projById[a.project_id]
              const d = new Date(a.at)
              const day = dayLabel(d)
              const sep = day !== lastDay ? <li className="ap-feed__day" key={`d-${a.id}`}>{day}</li> : null
              lastDay = day
              return [sep, (
                <li key={a.id}>
                  <Avatar user={actor} size={30} />
                  <div className="min-w-0 flex-grow-1">
                    <div className="ap-feed__text">
                      <b style={{ color: 'var(--ap-text)' }}>{actor?.name ?? 'Someone'}</b> {a.kind === 'UPDATE' ? 'posted a client update' : a.text}
                      {a.task_key && p && <> <Link to={`/projects/${p.slug}/board?task=${a.task_key}`}><code className="tabular">{a.task_key}</code></Link></>}
                    </div>
                    {(a.detail || a.kind === 'UPDATE') && <blockquote className="ap-feed__quote">{a.detail ?? a.text}</blockquote>}
                    <div className="ap-feed__time d-flex align-items-center gap-2 flex-wrap">
                      {p && <Link to={`/projects/${p.slug}/overview`} className="ap-chip"><i style={{ background: p.color }} />{p.name}</Link>}
                      <span title={format(d, 'd MMM yyyy, h:mm a')}>{timeAgo(a.at)}</span>
                    </div>
                  </div>
                </li>
              )]
            })}
          </ul>
        )}
        {rows.length > shown && <div className="text-center p-3"><button className="btn btn-outline-secondary btn-sm" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more</button></div>}
      </div>
      <p className="text-faint mt-2 mb-0" style={{ fontSize: '0.76rem' }}>Shows the newest 400 entries.</p>
    </>
  )
}
