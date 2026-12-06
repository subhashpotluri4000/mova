import { Search, X } from 'lucide-react'
import { PRIORITIES, TAGS } from '../../lib/constants'
import { EMPTY_FILTERS, hasFilters } from '../../lib/taskFilters'

/** Search + dropdown filters shared by Board, Backlog and My Tasks. Pass only the filters a screen needs. */
export default function TaskFilters({ value, onChange, projects, assignees, sprints, meId, showAssignee = true }) {
  const set = (k, v) => onChange({ ...value, [k]: v })
  return (
    <div className="ap-filters" role="search" aria-label="Filter tasks">
      <div className="ap-filters__search">
        <Search size={16} />
        <input className="form-control" placeholder="Search by title or key…" aria-label="Search tasks" value={value.q} onChange={(e) => set('q', e.target.value)} />
      </div>
      {projects && (
        <select className="form-select" aria-label="Filter by project" value={value.project} onChange={(e) => set('project', e.target.value)}>
          <option value="">All projects</option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
      <select className="form-select" aria-label="Filter by priority" value={value.priority} onChange={(e) => set('priority', e.target.value)}>
        <option value="">All priorities</option>
        {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
      </select>
      <select className="form-select" aria-label="Filter by type" value={value.tag} onChange={(e) => set('tag', e.target.value)}>
        <option value="">All types</option>
        {TAGS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      {showAssignee && (
        <select className="form-select" aria-label="Filter by assignee" value={value.assignee} onChange={(e) => set('assignee', e.target.value)}>
          <option value="">Anyone</option>
          {meId && <option value={meId}>Assigned to me</option>}
          <option value="none">Unassigned</option>
          {assignees.filter((u) => u.id !== meId).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      )}
      {sprints && (
        <select className="form-select" aria-label="Filter by sprint" value={value.sprint} onChange={(e) => set('sprint', e.target.value)}>
          <option value="">Any sprint</option>
          <option value="active">Active sprint</option>
          <option value="none">Not in a sprint</option>
          {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      )}
      {hasFilters(value) && <button className="btn btn-ghost btn-sm d-inline-flex align-items-center gap-1" onClick={() => onChange({ ...EMPTY_FILTERS })}><X size={14} /> Clear filters</button>}
    </div>
  )
}
