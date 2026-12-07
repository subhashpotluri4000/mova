import { useEffect, useState } from 'react'
import { addDays, format } from 'date-fns'
import Modal from '../../components/ui/Modal'
import Field from '../../components/ui/Field'
import { useTasksStore } from '../../store/tasksStore'
import { useUiStore } from '../../store/uiStore'

const SPRINT_STATES = [{ value: 'PLANNED', label: 'Planned' }, { value: 'ACTIVE', label: 'Active' }, { value: 'COMPLETED', label: 'Completed' }]
const day = (iso) => (iso ? (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : format(new Date(iso), 'yyyy-MM-dd')) : '')
const blank = () => ({ name: '', goal: '', starts_at: format(new Date(), 'yyyy-MM-dd'), ends_at: format(addDays(new Date(), 14), 'yyyy-MM-dd'), state: 'PLANNED' })

/** Create or edit a sprint (name, goal, dates, status). Same MANAGE_TASKS permission as tasks. */
export default function SprintFormModal({ open, onClose, project, sprint }) {
  const createSprint = useTasksStore((s) => s.createSprint)
  const updateSprint = useTasksStore((s) => s.updateSprint)
  const push = useUiStore((s) => s.pushToast)
  const editing = !!sprint
  const [v, setV] = useState(blank())
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setV(sprint ? { name: sprint.name, goal: sprint.goal ?? '', starts_at: day(sprint.starts_at), ends_at: day(sprint.ends_at), state: sprint.state } : blank())
    setErrors({})
  }, [open, sprint])

  const set = (k, val) => setV((x) => ({ ...x, [k]: val }))
  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    const res = await (editing ? updateSprint(sprint.id, v) : createSprint({ ...v, project_id: project.id }))
    setSaving(false)
    if (!res.ok) {
      setErrors(res.errors ?? {})
      if (res.error) push({ title: 'Couldn’t save the sprint', body: res.error, tone: 'danger' })
      return
    }
    push({ title: editing ? 'Sprint updated' : 'Sprint created', body: res.sprint.name, tone: 'success' })
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit sprint' : 'Create sprint'} subtitle={project?.name}
      footer={<><button type="button" className="btn btn-outline-neutral" onClick={onClose}>Cancel</button><button type="submit" form="sprint-form" className="btn btn-primary" disabled={saving}>{editing ? 'Save changes' : 'Create sprint'}</button></>}>
      <form id="sprint-form" onSubmit={submit} noValidate className="row g-3">
        <div className="col-12"><Field label="Sprint name" required error={errors.name}><input className="form-control" value={v.name} placeholder="e.g. Sprint 16 · Reporting" onChange={(e) => set('name', e.target.value)} autoFocus /></Field></div>
        <div className="col-12"><Field label="Goal" error={errors.goal}><input className="form-control" value={v.goal} maxLength={200} placeholder="What should be true when the sprint ends?" onChange={(e) => set('goal', e.target.value)} /></Field></div>
        <div className="col-6"><Field label="Start date" required error={errors.starts_at}><input type="date" className="form-control" value={v.starts_at} onChange={(e) => set('starts_at', e.target.value)} /></Field></div>
        <div className="col-6"><Field label="End date" required error={errors.ends_at}><input type="date" className="form-control" value={v.ends_at} onChange={(e) => set('ends_at', e.target.value)} /></Field></div>
        <div className="col-12"><Field label="Status" required error={errors.state}><select className="form-select" value={v.state} onChange={(e) => set('state', e.target.value)}>{SPRINT_STATES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></Field></div>
      </form>
    </Modal>
  )
}
