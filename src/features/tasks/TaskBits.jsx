import { CalendarDays, Eye, EyeOff } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Pill } from '../../components/ui/Badges'
import { dueState } from '../../lib/taskRules'

export const dueLabel = (d) => format(parseISO(d), 'd MMM')

/** Due date chip: red when overdue, amber when due within 2 days. */
export function DueChip({ task }) {
  if (!task.due_date) return <span className="text-faint" style={{ fontSize: '0.76rem' }}>No due date</span>
  const st = dueState(task)
  const tone = st === 'overdue' ? 'danger' : st === 'soon' ? 'warning' : 'neutral'
  return <Pill tone={tone} icon={CalendarDays}>{st === 'overdue' ? 'Overdue · ' : ''}{dueLabel(task.due_date)}</Pill>
}

/** Eye = the client can see this task; crossed eye = internal only. */
export function VisibilityIcon({ visible, hasClient = true, size = 14 }) {
  if (!hasClient) return null
  return visible
    ? <span className="ap-vis ap-vis--on" title="Visible to the client" aria-label="Visible to the client"><Eye size={size} /></span>
    : <span className="ap-vis" title="Internal only" aria-label="Internal only"><EyeOff size={size} /></span>
}
