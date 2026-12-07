import { useState } from 'react'
import { Clock3 } from 'lucide-react'
import Field from '../../components/ui/Field'
import { useTasksStore } from '../../store/tasksStore'
import { useUiStore } from '../../store/uiStore'
import { formatDuration } from '../../lib/taskRules'

/** Log time against a task: duration ("1.5", "1h 30m", "45m"), a short note, billable or not. Hours only — no billing. */
export default function TimeLogForm({ tasks, fixedTaskId, disabled, disabledReason }) {
  const logTime = useTasksStore((s) => s.logTime)
  const push = useUiStore((s) => s.pushToast)
  const [v, setV] = useState({ task_id: fixedTaskId ?? '', duration: '', description: '', is_billable: true })
  const [errors, setErrors] = useState({})
  const set = (k, val) => setV((x) => ({ ...x, [k]: val }))

  const submit = async (e) => {
    e.preventDefault()
    const res = await logTime({ ...v, task_id: fixedTaskId ?? v.task_id })
    if (!res.ok) {
      setErrors(res.errors ?? {})
      if (res.error) push({ title: 'Couldn’t log time', body: res.error, tone: 'danger' })
      return
    }
    setErrors({})
    setV((x) => ({ ...x, duration: '', description: '' }))
    push({ title: 'Time logged', body: `${formatDuration(res.entry.hours_spent)} added to ${tasks.find((t) => t.id === res.entry.task_id)?.key ?? 'the task'}.`, tone: 'success' })
  }

  if (disabled) return <div className="ap-banner mb-0" role="status"><Clock3 size={18} /><div className="ap-banner__text">{disabledReason}</div></div>

  return (
    <form onSubmit={submit} noValidate className="row g-2 align-items-start" aria-label="Log time">
      {!fixedTaskId && (
        <div className="col-12 col-md-4">
          <Field label="Task" required error={errors.task_id}>
            <select className="form-select" value={v.task_id} onChange={(e) => set('task_id', e.target.value)}>
              <option value="">Choose a task…</option>
              {tasks.map((t) => <option key={t.id} value={t.id}>{t.key} · {t.title}</option>)}
            </select>
          </Field>
        </div>
      )}
      <div className={fixedTaskId ? 'col-12 col-sm-4' : 'col-6 col-md-2'}>
        <Field label="Duration" required error={errors.duration}>
          <input className="form-control" value={v.duration} placeholder="1h 30m" onChange={(e) => set('duration', e.target.value)} />
        </Field>
      </div>
      <div className={fixedTaskId ? 'col-12 col-sm-8' : 'col-12 col-md-4'}>
        <Field label="What did you work on?" required error={errors.description}>
          <input className="form-control" value={v.description} maxLength={200} placeholder="Short work description" onChange={(e) => set('description', e.target.value)} />
        </Field>
      </div>
      <div className={`${fixedTaskId ? 'col-12' : 'col-12 col-lg-2 flex-wrap'} d-flex align-items-end justify-content-between gap-3`} style={{ paddingTop: 0 }}>
        <div className="form-check mb-2">
          <input className="form-check-input" type="checkbox" id={`bill-${fixedTaskId ?? 'x'}`} checked={v.is_billable} onChange={(e) => set('is_billable', e.target.checked)} />
          <label className="form-check-label" htmlFor={`bill-${fixedTaskId ?? 'x'}`}>Billable</label>
        </div>
        <button type="submit" className="btn btn-primary d-inline-flex align-items-center gap-2"><Clock3 size={15} /> Log time</button>
      </div>
    </form>
  )
}
