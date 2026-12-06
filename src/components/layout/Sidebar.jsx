import { NavLink } from 'react-router-dom'
import { MovaLogo, BRAND } from '../brand/Brand'
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { NAV_SECTIONS } from './navConfig'
import { can } from '../../lib/permissions'
import { useUiStore } from '../../store/uiStore'
import { useCurrentUser, useVisibleProjects } from '../../store/selectors'
import { useSessionStore } from '../../store/sessionStore'
import { useChatStore } from '../../store/chatStore'
import Avatar from '../ui/Avatar'
import { RoleBadge } from '../ui/Badges'

const Badge = ({ n }) => (n > 0 ? <span className="ap-nav-badge" aria-label={`${n} unread`}>{n > 99 ? '99+' : n}</span> : null)
function useChatUnread() {
  const userId = useSessionStore((s) => s.userId)
  return useChatStore((s) => s.totalUnread(userId))
}

export default function Sidebar() {
  const user = useCurrentUser()
  const chatUnread = useChatUnread()
  const projects = useVisibleProjects().filter((p) => p.status === 'ACTIVE')
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggle = useUiStore((s) => s.toggleSidebar)
  const closeDrawer = useUiStore((s) => s.closeDrawer)

  return (
    <aside className="ap-sidebar" aria-label="Primary">
      <div className="ap-sidebar__brand">
        <MovaLogo />
        <div className="flex-grow-1">
          <div className="ap-sidebar__name ap-wordmark" style={{ fontSize: '1.05rem' }}>{BRAND.name}</div>
          <div className="ap-sidebar__sub">{BRAND.tagline}</div>
        </div>
        <button className="ap-icon-btn ap-hide-desktop" onClick={closeDrawer} aria-label="Close menu"><X size={18} /></button>
      </div>

      <nav className="ap-sidebar__scroll">
        {NAV_SECTIONS.map((section) => {
          const items = section.items.filter((i) => !i.action || can(user.role, i.action))
          if (!items.length) return null
          return (
            <div key={section.label}>
              <div className="ap-sidebar__label">{section.label}</div>
              {items.map((item) => (
                <NavLink key={item.to} to={item.to} className="ap-nav-item ap-tip" data-tip={item.label} end={item.to === '/dashboard'}>
                  <item.icon size={19} />
                  <span className="ap-nav-item__text">{item.label}</span>
                  {item.to === '/chat' && <Badge n={chatUnread} />}
                </NavLink>
              ))}
            </div>
          )
        })}

        <div className="ap-sidebar__projects">
          <div className="ap-sidebar__label">Your projects</div>
          {projects.map((p) => (
            <NavLink key={p.id} to={`/projects/${p.slug}/overview`} className="ap-nav-item">
              <span className="ap-nav-item__dot" style={{ background: p.color }} />
              <span className="ap-nav-item__text">{p.name}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="ap-sidebar__footer">
        <div className="ap-sidebar__user">
          <Avatar user={user} size={34} presence />
          <div className="ap-sidebar__user-meta min-w-0">
            <div className="fw-600 ap-truncate" style={{ color: 'var(--ap-text)' }}>{user.name}</div>
            <RoleBadge role={user.role} />
          </div>
        </div>
        <button className="btn btn-ghost btn-sm w-100 mt-2 d-none d-lg-flex align-items-center justify-content-center gap-2 ap-tip" data-tip="Expand" onClick={toggle}>
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          <span className="ap-sidebar__collapse-label">Collapse</span>
        </button>
      </div>
    </aside>
  )
}
