import { useEffect, useMemo, useState } from 'react'
import Modal from '../../components/ui/Modal'
import Field from '../../components/ui/Field'
import { TASK_STATUSES, PRIORITIES, TAGS } from '../../lib/constants'
import { eligibleAssignees, projectHasClient, visibilityDefault } from '../../lib/taskRules'
import { useProjectsStore } from '../../store/projectsStore'
import { useTasksStore } from '../../store/tasksStore'
import { useUiStore } from '../../store/uiStore'

const blank = (project, status = 'BACKLOG') => ({
  title: '', description: '', client_description: '', project_id: project?.id ?? '', tag: 'FEATURE', priority: 'MEDIUM', assignee_id: '', due_date: '',
  status, sprint_id: '', is_visible_to_client: visibilityDefault(project, 'FEATURE'),
})
const fromTask = (t) => ({
  title: t.title, description: t.description ?? '', client_description: t.client_description ?? '', project_id: t.project_id, tag: t.tag, priority: t.priority, assignee_id: t.assignee_id ?? '',
  due_date: t.due_date ?? '', status: t.status, sprint_id: t.sprint_id ?? '', is_visible_to_client: t.is_visible_to_client,
})

/**
 * Create / Edit task.
 *  - `projects`: the projects the user may create in (a single one when opened from a project page).
 *  - Project is fixed once a task exists (its key, e.g. LUM-7, belongs to the project).
 *  - Client visibility follows the tag's default (Feature = visible; Bug/Hotfix/Chore = hidden) until the
 *    user flips the switch themselves. Internal SaaS projects have no client, so the switch is hidden.
 */
export default function TaskFormModal({ open, onClose, task, projects, defaultProjectId, defaultStatus, onSaved }) {
  const users = useProjectsStore((s) => s.users)
  const members = useProjectsStore((s) => s.members)
  const sprints = useTasksStore((s) => s.sprints)
  const createTask = useTasksStore((s) => s.createTask)
  const updateTask = useTasksStore((s) => s.updateTask)
  const push = useUiStore((s) => s.pushToast)
  const editing = !!task
  const [v, setV] = useState(blank(null))
  const [errors, setErrors] = useState({})
  const [visTouched, setVisTouched] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    const project = projects.find((p) => p.id === (task?.project_id ?? defaultProjectId)) ?? (projects.length === 1 ? projects[0] : null)
    setV(task ? fromTask(task) : blank(project, defaultStatus))
    setErrors({})
    setVisTouched(!!task)
  }, [open, task, projects, defaultProjectId, defaultStatus])

  const project = projects.find((p) => p.id === v.project_id) ?? null
  const hasClient = projectHasClient(project)
  const assignees = useMemo(() => eligibleAssignees(project, members, users), [project, members, users])
  const orphan = editing && v.assignee_id && !assignees.some((u) => u.id === v.assignee_id) ? users.find((u) => u.id === v.assignee_id) : null
  const sprintOptions = sprints.filter((s) => s.project_id === v.project_id && (s.state !== 'COMPLETED' || s.id === task?.sprint_id))

  const set = (k, val) => setV((x) => ({ ...x, [k]: val }))
  const onTag = (tag) => setV((x) => ({ ...x, tag, is_visible_to_client: visTouched ? x.is_visible_to_client : visibilityDefault(project, tag) }))
  const onProject = (id) => {
    const p = projects.find((x) => x.id === id)
    setV((x) => ({ ...x, project_id: id, assignee_id: '', sprint_id: '', is_visible_to_client: visTouched ? x.is_visible_to_client && projectHasClient(p) : visibilityDefault(p, x.tag) }))
  }

  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    let res
    try {
      res = await (editing ? updateTask(task.id, v) : createTask(v))
    } finally {
      setSaving(false)
    }
    if (!res.ok) {
      setErrors(res.errors ?? {})
      if (res.error) push({ title: 'Couldn’t save the task', body: res.error, tone: 'danger' })
      return
    }
    if (editing && !res.changed) push({ title: 'No changes', body: `${task.key} is already up to date.`, tone: 'info' })
    else push({ title: editing ? 'Task updated' : 'Task created', body: editing ? `${task.key} was saved.` : `${res.task.key} · ${res.task.title} was added to ${TASK_STATUSES.find((s) => s.value === res.task.status).label}.`, tone: 'success' })
    onSaved?.(res.task)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? `Edit ${task.key}` : 'Create task'}
      subtitle={editing ? 'Changes are saved to the task history.' : 'New tasks appear on the board and in the backlog straight away.'}
      footer={
        <>
          <button type="button" className="btn btn-outline-neutral" onClick={onClose}>Cancel</button>
          <button type="submit" form="task-form" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create task'}</button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} noValidate className="row g-3">
        <div className="col-12">
          <Field label="Title" required error={errors.title}>
            <input className="form-control" value={v.title} maxLength={120} placeholder="e.g. Add order tracking page" onChange={(e) => set('title', e.target.value)} autoFocus />
          </Field>
        </div>
        <div className="col-12">
          <Field label="Description" error={errors.description} hint="Markdown is supported: **bold**, `code`, lists and ``` code blocks.">
            <textarea className="form-control" rows={4} value={v.description} onChange={(e) => set('description', e.target.value)} />
          </Field>
        </div>
        <div className="col-12 col-md-6">
          <Field label="Project" required error={errors.project_id}>
            <select className="form-select" value={v.project_id} disabled={editing || projects.length === 1} onChange={(e) => onProject(e.target.value)}>
              {!v.project_id && <option value="">Choose a project…</option>}
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        </div>
        <div className="col-12 col-md-6">
          <Field label="Assignee" error={errors.assignee_id} hint={project ? undefined : 'Pick a project first.'}>
            <select className="form-select" value={v.assignee_id} disabled={!project} onChange={(e) => set('assignee_id', e.target.value)}>
              <option value="">Unassigned</option>
              {orphan && <option value={orphan.id}>{orphan.name} (no longer on this project)</option>}
              {assignees.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </Field>
        </div>
        <div className="col-6 col-md-4">
          <Field label="Type" required error={errors.tag}>
            <select className="form-select" value={v.tag} onChange={(e) => onTag(e.target.value)}>{TAGS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
          </Field>
        </div>
        <div className="col-6 col-md-4">
          <Field label="Priority" required error={errors.priority}>
            <select className="form-select" value={v.priority} onChange={(e) => set('priority', e.target.value)}>{PRIORITIES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
          </Field>
        </div>
        <div className="col-12 col-md-4">
          <Field label="Status" required error={errors.status}>
            <select className="form-select" value={v.status} onChange={(e) => set('status', e.target.value)}>{TASK_STATUSES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
          </Field>
        </div>
        <div className="col-12 col-md-6">
          <Field label="Due date" error={errors.due_date}>
            <input type="date" className="form-control" value={v.due_date} onChange={(e) => set('due_date', e.target.value)} />
          </Field>
        </div>
        <div className="col-12 col-md-6">
          <Field label="Sprint" error={errors.sprint_id} hint={project && sprintOptions.length === 0 ? 'No open sprints on this project yet.' : undefined}>
            <select className="form-select" value={v.sprint_id} disabled={!project} onChange={(e) => set('sprint_id', e.target.value)}>
              <option value="">No sprint</option>
              {sprintOptions.map((s) => <option key={s.id} value={s.id}>{s.name}{s.state === 'ACTIVE' ? ' (active)' : ''}</option>)}
            </select>
          </Field>
        </div>
        <div className="col-12">
          {hasClient ? (
            <div className={`ap-vis-switch ${v.is_visible_to_client ? 'is-on' : ''}`}>
              <div className="form-check form-switch mb-0">
                <input className="form-check-input" type="checkbox" role="switch" id="task-visible" checked={v.is_visible_to_client} onChange={(e) => { setVisTouched(true); set('is_visible_to_client', e.target.checked) }} />
                <label className="form-check-label fw-600" htmlFor="task-visible">Visible to the client</label>
              </div>
              <div className="text-muted-2" style={{ fontSize: '0.8rem' }}>
                {v.is_visible_to_client ? 'The client will see the title, the client-facing description and the progress of this task in their portal.' : 'Internal only — hidden from the client. Bugs, hotfixes and chores start hidden.'}
              </div>
              {errors.is_visible_to_client && <div className="invalid-feedback d-block">{errors.is_visible_to_client}</div>}
            </div>
          ) : project ? (
            <div className="ap-vis-switch"><div className="text-muted-2" style={{ fontSize: '0.82rem' }}>This is an internal project, so tasks are never visible to clients.</div></div>
          ) : null}
        </div>
        {hasClient && v.is_visible_to_client && (
          <div className="col-12">
            <Field label="Client-facing description" error={errors.client_description} hint="Plain language for the client. The internal description above is never shown to them.">
              <textarea className="form-control" rows={3} maxLength={1000} value={v.client_description} onChange={(e) => set('client_description', e.target.value)} />
            </Field>
          </div>
        )}
      </form>
    </Modal>
  )
}
