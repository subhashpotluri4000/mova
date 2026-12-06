import { ROLE_LABELS } from '../../lib/permissions'
import { statusMeta, priorityMeta, tagMeta, projectTypeMeta, projectStatusMeta } from '../../lib/constants'

export function Pill({ tone = 'neutral', dot = false, icon: Icon, children, className = '' }) {
  return (
    <span className={`ap-pill ${tone !== 'neutral' ? `ap-pill--${tone}` : ''} ${className}`}>
      {dot && <span className="ap-pill__dot" />}
      {Icon && <Icon size={12} />}
      {children}
    </span>
  )
}

const ROLE_TONE = { ADMIN: 'primary', DEV: 'info', CLIENT: 'warning' }
export const RoleBadge = ({ role }) => <Pill tone={ROLE_TONE[role]}>{ROLE_LABELS[role]}</Pill>

export const StatusBadge = ({ status }) => {
  const m = statusMeta(status)
  return <Pill tone={m.tone} dot>{m.label}</Pill>
}
export const PriorityBadge = ({ priority }) => {
  const m = priorityMeta(priority)
  return <Pill tone={m.tone}>{m.label}</Pill>
}
export const TagBadge = ({ tag }) => {
  const m = tagMeta(tag)
  return <Pill tone={m.tone}>{m.label}</Pill>
}
export const ProjectTypeBadge = ({ type }) => {
  const m = projectTypeMeta(type)
  return <Pill tone={m.tone}>{m.label}</Pill>
}
export const ProjectStatusBadge = ({ status }) => {
  const m = projectStatusMeta(status)
  return <Pill tone={m.tone} dot>{m.label}</Pill>
}
