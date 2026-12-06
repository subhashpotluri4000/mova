import { NavLink } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { NAV_SECTIONS, BOTTOM_TABS } from './navConfig'
import { useUiStore } from '../../store/uiStore'
import { useRole } from '../../store/selectors'
import { useSessionStore } from '../../store/sessionStore'
import { useChatStore } from '../../store/chatStore'
import { can } from '../../lib/permissions'

export default function BottomTabBar() {
  const userId = useSessionStore((s) => s.userId)
  const chatUnread = useChatStore((s) => s.totalUnread(userId))
  const role = useRole()
  const openDrawer = useUiStore((s) => s.openDrawer)
  const items = NAV_SECTIONS.flatMap((s) => s.items).filter((i) => BOTTOM_TABS.includes(i.to) && (!i.action || can(role, i.action)))
  return (
    <nav className="ap-bottomnav" aria-label="Quick navigation">
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} className={({ isActive }) => `ap-bottomnav__item ${isActive ? 'active' : ''}`}>
          <i.icon size={21} />
          {i.label}
          {i.to === '/chat' && chatUnread > 0 && <span className="ap-nav-badge ap-nav-badge--tab" aria-label={`${chatUnread} unread`}>{chatUnread > 99 ? '99+' : chatUnread}</span>}
        </NavLink>
      ))}
      <button className="ap-bottomnav__item" onClick={openDrawer}>
        <Menu size={21} />
        Menu
      </button>
    </nav>
  )
}
