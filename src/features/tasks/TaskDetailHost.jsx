import { useSearchParams } from 'react-router-dom'
import TaskDetailModal from './TaskDetailModal'
import { useVisibleTasks, useCan } from '../../store/selectors'
import { ACTIONS } from '../../lib/permissions'

/**
 * Opens the task named in `?task=KEY`. It only looks in the tasks THIS user may see, and only for roles that
 * may work with tasks — so a client (or a developer outside the project) who types a task key in the URL
 * simply gets nothing.
 */
export default function TaskDetailHost() {
  const [params, setParams] = useSearchParams()
  const tasks = useVisibleTasks()
  const allowed = useCan(ACTIONS.MANAGE_TASKS)
  const key = params.get('task')
  const task = key && allowed ? tasks.find((t) => t.key === key) : null
  if (!task) return null
  const close = () => setParams((prev) => { const n = new URLSearchParams(prev); n.delete('task'); return n }, { replace: true })
  return <TaskDetailModal key={task.id} task={task} onClose={close} />
}

/** Helper for opening a task from a list: keeps other params, sets ?task=KEY */
export function openTaskParams(setParams, key) {
  setParams((prev) => { const n = new URLSearchParams(prev); n.set('task', key); return n })
}
