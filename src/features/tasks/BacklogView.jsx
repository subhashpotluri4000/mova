import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Pencil, Rocket, ListTodo, SearchX, Check, X } from 'lucide-react'
import TaskFilters from './TaskFilters'
import TaskFormModal from './TaskFormModal'
import TaskDetailHost, { openTaskParams } from './TaskDetailHost'
import { DueChip, VisibilityIcon } from './TaskBits'
import { PriorityBadge, TagBadge, Pill } from '../../components/ui/Badges'
import { EmptyState } from '../../components/ui/Feedback'
import { Dropdown, DropdownItem, DropdownHeading, DropdownSeparator } from '../../components/ui/Dropdown'
import Avatar from '../../components/ui/Avatar'
import { useCan, useCurrentUser, useVisibleTasks, useVisibleSprints, useActiveProjects } from '../../store/selectors'
import { useProjectsStore } from '../../store/projectsStore'
import { useTasksStore } from '../../store/tasksStore'
import { useUiStore } from '../../store/uiStore'
import { ACTIONS } from '../../lib/permissions'
import { EMPTY_FILTERS, filterTasks, byPriority, hasFilters } from '../../lib/taskFilters'
import { eligibleAssignees, projectHasClient } from '../../lib/taskRules'

/**
 * Backlog = tasks in the BACKLOG status. Used on a project's "Backlog & Sprints" tab (`project` given) and on the
 * workspace-wide /backlog page (no `project`: a project filter is shown instead).
 */
export default function BacklogView({ project }) {
  const me = useCurrentUser()
  const activeProjects = useActiveProjects()
  const allVisible = useVisibleTasks()
  const allSprints = useVisibleSprints()
  const users = useProjectsStore((s) => s.users)
  const members = useProjectsStore((s) => s.members)
  const updateTask = useTasksStore((s) => s.updateTask)
  const push = useUiStore((s) => s.pushToast)
  const canManage = useCan(ACTIONS.MANAGE_TASKS)
  const [, setParams] = useSearchParams()
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS })
  const [form, setForm] = useState(null) // { task? }

  const scopeProjects = project ? [project] : activeProjects
  const scopeIds = new Set(scopeProjects.map((p) => p.id))
  const writable = (p) => p?.status === 'ACTIVE'
  const projectById = useMemo(() => Object.fromEntries(scopeProjects.map((p) => [p.id, p])), [scopeProjects]) // eslint-disable-line react-hooks/exhaustive-deps
  const sprints = allSprints.filter((s) => scopeIds.has(s.project_id))
  const backlog = allVisible.filter((t) => t.status === 'BACKLOG' && scopeIds.has(t.project_id))
  const rows = filterTasks(backlog, filters, sprints).sort(byPriority)
  const everyone = useMemo(() => {
    const ids = new Set(members.filter((m) => scopeIds.has(m.project_id)).map((m) => m.user_id))
    return users.filter((u) => ids.has(u.id) && u.role !== 'CLIENT')
  }, [members, users, scopeIds.size]) // eslint-disable-line react-hooks/exhaustive-deps
  const unplanned = backlog.filter((t) => !t.sprint_id).length

  const apply = async (task, patch, okText) => {
    const res = await updateTask(task.id, patch)
    if (!res.ok) push({ title: 'Couldn’t update the task', body: res.error ?? Object.values(res.errors ?? {})[0], tone: 'danger' })
    else push({ title: okText, body: task.key, tone: 'success' })
  }
  const sprintName = (id) => sprints.find((s) => s.id === id)?.name

  return (
    <>
      <TaskFilters
        value={filters} onChange={setFilters} projects={project ? null : scopeProjects} assignees={everyone} sprints={sprints.length ? sprints : null} meId={me.id}
      />
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
        <div className="text-muted-2" aria-live="polite" data-testid="backlog-summary">
          {hasFilters(filters) ? `${rows.length} of ${backlog.length} backlog tasks match` : `${backlog.length} backlog task${backlog.length === 1 ? '' : 's'} · ${unplanned} not in a sprint`}
        </div>
        {canManage && scopeProjects.some(writable) && (
          <button className="btn btn-primary d-inline-flex align-items-center gap-2" onClick={() => setForm({})}><Plus size={16} /> New task</button>
        )}
      </div>

      <div className="ap-card" data-testid="backlog-list">
        {backlog.length === 0 ? (
          <EmptyState icon={ListTodo} title="The backlog is empty" description="New tasks start in the Backlog. Create one to get planning." action={canManage && scopeProjects.some(writable) && <button className="btn btn-primary" onClick={() => setForm({})}>Create a task</button>} />
        ) : rows.length === 0 ? (
          <EmptyState icon={SearchX} title="No backlog tasks match" description="Try a different search or clear the filters." action={<button className="btn btn-outline-neutral" onClick={() => setFilters({ ...EMPTY_FILTERS })}>Clear filters</button>} />
        ) : (
          rows.map((t) => {
            const p = projectById[t.project_id]
            const open = writable(p)
            const taskSprints = sprints.filter((s) => s.project_id === t.project_id && s.state !== 'COMPLETED')
            const active = taskSprints.find((s) => s.state === 'ACTIVE')
            const assignees = eligibleAssignees(p, members, users)
            const assignee = users.find((u) => u.id === t.assignee_id)
            return (
              <div key={t.id} className="ap-bl-row" data-task={t.key}>
                <div className="ap-bl-row__main">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <span className="ap-task__key">{t.key}</span>
                    <button className="ap-bl-row__title" onClick={() => openTaskParams(setParams, t.key)}>{t.title}</button>
                    <VisibilityIcon visible={t.is_visible_to_client} hasClient={projectHasClient(p)} />
                  </div>
                  <div className="d-flex align-items-center gap-2 flex-wrap mt-1">
                    {!project && p && <span className="ap-chip"><i style={{ background: p.color }} />{p.name}</span>}
                    <PriorityBadge priority={t.priority} /><TagBadge tag={t.tag} />
                    <DueChip task={t} />
                    {t.sprint_id && <Pill tone="primary" icon={Rocket}>{sprintName(t.sprint_id) ?? 'Sprint'}</Pill>}
                  </div>
                </div>
                <div className="ap-bl-row__actions">
                  {canManage && open ? (
                    <>
                      <label className="visually-hidden" htmlFor={`as-${t.id}`}>Assignee for {t.key}</label>
                      <select id={`as-${t.id}`} className="form-select form-select-sm ap-bl-row__assign" value={t.assignee_id ?? ''} onChange={(e) => apply(t, { assignee_id: e.target.value || null }, e.target.value ? 'Task assigned' : 'Task unassigned')}>
                        <option value="">Unassigned</option>
                        {assignee && !assignees.some((u) => u.id === assignee.id) && <option value={assignee.id}>{assignee.name} (not on project)</option>}
                        {assignees.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                      </select>
                      {active && t.sprint_id !== active.id && (
                        <button className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1" onClick={() => apply(t, { sprint_id: active.id }, `Moved into ${active.name}`)}><Rocket size={14} /> Move to active sprint</button>
                      )}
                      <Dropdown
                        panelStyle={{ minWidth: 230 }}
                        trigger={() => <button className="btn btn-sm btn-outline-neutral" aria-label={`Sprint options for ${t.key}`}>Sprint</button>}
                      >
                        {(close) => (
                          <>
                            <DropdownHeading>Add to sprint</DropdownHeading>
                            {taskSprints.length === 0 && <div className="px-3 py-2 text-muted-2">No open sprints on this project.</div>}
                            {taskSprints.map((s) => (
                              <DropdownItem key={s.id} icon={t.sprint_id === s.id ? Check : Rocket} active={t.sprint_id === s.id} onClick={() => { close(); if (t.sprint_id !== s.id) apply(t, { sprint_id: s.id }, `Moved into ${s.name}`) }}>{s.name}{s.state === 'ACTIVE' ? ' · active' : ''}</DropdownItem>
                            ))}
                            {t.sprint_id && <><DropdownSeparator /><DropdownItem icon={X} onClick={() => { close(); apply(t, { sprint_id: null }, 'Removed from sprint') }}>Remove from sprint</DropdownItem></>}
                          </>
                        )}
                      </Dropdown>
                      <button className="btn btn-sm btn-outline-neutral d-inline-flex align-items-center gap-1" onClick={() => setForm({ task: t })} aria-label={`Edit ${t.key}`}><Pencil size={14} /> Edit</button>
                    </>
                  ) : (
                    assignee ? <span className="d-inline-flex align-items-center gap-2 text-muted-2"><Avatar user={assignee} size={24} />{assignee.name.split(' ')[0]}</span> : <span className="text-faint">Unassigned</span>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      <TaskFormModal
        open={!!form} onClose={() => setForm(null)} task={form?.task}
        projects={form?.task ? [projectById[form.task.project_id]].filter(Boolean) : scopeProjects.filter(writable)}
        defaultProjectId={project?.id}
      />
      <TaskDetailHost />
    </>
  )
}
