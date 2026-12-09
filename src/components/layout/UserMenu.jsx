import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, Table2, ChevronDown, RotateCcw, Settings, Moon, Sun } from 'lucide-react'
import { getThemeChoice, resolveTheme, setThemeChoice } from '../../lib/theme'
import { ConfirmModal } from '../ui/Modal'
import { resetDemoData } from '../../store/demoData'
import { useSessionStore } from '../../store/sessionStore'
import { signOutAll } from '../../lib/auth'
import { useUiStore } from '../../store/uiStore'
import { useCurrentUser } from '../../store/selectors'
import { Dropdown, DropdownItem, DropdownSeparator, DropdownHeading } from '../ui/Dropdown'
import { RoleSwitcherList } from './RoleSwitcher'
import { RoleBadge } from '../ui/Badges'
import Avatar from '../ui/Avatar'

export default function UserMenu() {
  const user = useCurrentUser()
  const isReal = useSessionStore((s) => s.mode === 'real')
  const openMatrix = useUiStore((s) => s.openMatrix)
  const pushToast = useUiStore((s) => s.pushToast)
  const navigate = useNavigate()
  const [confirmReset, setConfirmReset] = useState(false)

  const doReset = () => {
    resetDemoData()
    setConfirmReset(false)
    navigate('/dashboard')
    pushToast({ title: 'Demo data reset', body: 'The original MOVA mock data is back.', tone: 'success' })
  }

  return (
    <>
    <Dropdown
      panelStyle={{ width: 270 }}
      trigger={() => (
        <button className="btn btn-ghost d-flex align-items-center gap-2 p-1 pe-2" aria-label="Account menu">
          <Avatar user={user} size={32} presence />
          <ChevronDown size={14} className="text-faint ap-hide-mobile" />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="d-flex align-items-center gap-2 p-2">
            <Avatar user={user} size={40} />
            <div className="min-w-0">
              <div className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{user.name}</div>
              <div className="text-muted-2 ap-truncate" style={{ fontSize: '0.78rem' }}>{user.company ?? user.title}</div>
              <div className="mt-1"><RoleBadge role={user.role} /></div>
            </div>
          </div>
          <DropdownSeparator />
          {!isReal && (
            <div className="ap-hide-desktop">
              <DropdownHeading>Demo: view as</DropdownHeading>
              <RoleSwitcherList close={close} />
              <DropdownSeparator />
            </div>
          )}
          <DropdownItem icon={Settings} onClick={() => { close(); navigate('/settings') }}>Settings and password</DropdownItem>
          <DropdownItem icon={resolveTheme(getThemeChoice()) === 'dark' ? Sun : Moon} onClick={() => { setThemeChoice(resolveTheme(getThemeChoice()) === 'dark' ? 'light' : 'dark'); close() }}>{resolveTheme(getThemeChoice()) === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}</DropdownItem>
          <DropdownItem icon={Table2} onClick={() => { openMatrix(); close() }}>View access matrix</DropdownItem>
          {!isReal && <DropdownItem icon={RotateCcw} onClick={() => { close(); setConfirmReset(true) }}>Reset demo data</DropdownItem>}
          <DropdownItem icon={LogOut} danger onClick={() => { close(); signOutAll(); navigate('/login') }}>Sign out</DropdownItem>
        </>
      )}
    </Dropdown>
    <ConfirmModal open={confirmReset} onClose={() => setConfirmReset(false)} onConfirm={doReset} title="Reset demo data?" confirmLabel="Reset demo data" tone="danger">
      Projects, members, status changes and activity go back to the original mock dataset. Your sign-in stays as it is.
    </ConfirmModal>
    </>
  )
}
