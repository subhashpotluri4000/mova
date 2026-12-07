import { ShieldCheck, Code2, Briefcase, Check } from 'lucide-react'
import { ROLES, ROLE_LABELS } from '../../lib/permissions'
import { PERSONAS } from '../../mock/users'
import { useSessionStore } from '../../store/sessionStore'
import { useProjectsStore } from '../../store/projectsStore'
import { useUiStore } from '../../store/uiStore'
import { useRole } from '../../store/selectors'
import { DropdownItem } from '../ui/Dropdown'

const ROLE_ICONS = { ADMIN: ShieldCheck, DEV: Code2, CLIENT: Briefcase }
const SHORT = { ADMIN: 'Admin', DEV: 'Developer', CLIENT: 'Client' }

function useSwitch() {
  const switchRole = useSessionStore((s) => s.switchRole)
  const users = useProjectsStore((s) => s.users)
  const push = useUiStore((s) => s.pushToast)
  return (role) => {
    switchRole(role)
    const u = users.find((x) => x.id === PERSONAS[role])
    push({ title: `Now viewing as ${ROLE_LABELS[role]}`, body: `${u.name} · ${u.title}`, tone: 'info' })
  }
}

/** Desktop: segmented control. */
export function RoleSwitcher() {
  const role = useRole()
  const switchTo = useSwitch()
  const isReal = useSessionStore((s) => s.mode === 'real')
  if (isReal) return null // real accounts have one role; only the demo can switch
  return (
    <div className="ap-segmented" role="group" aria-label="Demo role switcher">
      {Object.keys(ROLES).map((r) => {
        const Icon = ROLE_ICONS[r]
        return (
          <button key={r} className={`ap-segmented__btn ${role === r ? 'is-active' : ''}`} onClick={() => role !== r && switchTo(r)} aria-pressed={role === r}>
            <Icon size={14} />
            {SHORT[r]}
          </button>
        )
      })}
    </div>
  )
}

/** Compact version rendered inside the user menu (mobile + small screens). */
export function RoleSwitcherList({ close }) {
  const role = useRole()
  const switchTo = useSwitch()
  const isReal = useSessionStore((s) => s.mode === 'real')
  if (isReal) return null
  return Object.keys(ROLES).map((r) => (
    <DropdownItem
      key={r}
      icon={ROLE_ICONS[r]}
      active={role === r}
      onClick={() => {
        if (role !== r) switchTo(r)
        close()
      }}
    >
      {ROLE_LABELS[r]}
      {role === r && <Check size={14} className="ms-2" />}
    </DropdownItem>
  ))
}
