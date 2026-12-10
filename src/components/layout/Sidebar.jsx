import { useLayoutEffect, useRef } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { MovaMark, MovaWordmark } from '../brand/Brand'
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { NAV_SECTIONS } from './navConfig'
import { can } from '../../lib/permissions'
import { useUiStore } from '../../store/uiStore'
import { useCurrentUser, useVisibleProjects } from '../../store/selectors'
import { useSessionStore } from '../../store/sessionStore'
import { useChatStore } from '../../store/chatStore'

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
  const { pathname } = useLocation()
  const navRef = useRef(null)
  const gliderRef = useRef(null)
  const placed = useRef(false)

  // The highlight behind the active menu item slides to the new item instead of jumping.
  useLayoutEffect(() => {
    const nav = navRef.current
    const g = gliderRef.current
    if (!nav || !g) return
    const place = () => {
      const a = nav.querySelector('.ap-nav-item.active')
      if (!a || !a.offsetWidth) { g.style.opacity = '0'; return }
      if (!placed.current) g.style.transition = 'none' // first time: appear in place, no slide from the top
      g.style.width = `${a.offsetWidth}px`
      g.style.height = `${a.offsetHeight}px`
      g.style.transform = `translate3d(${a.offsetLeft}px, ${a.offsetTop}px, 0)`
      g.style.opacity = '1'
      if (!placed.current) { void g.offsetWidth; g.style.transition = ''; placed.current = true }
    }
    place()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null
    ro?.observe(nav)
    return () => ro?.disconnect()
  }, [pathname, collapsed, projects.length])

  return (
    <aside className="ap-sidebar" aria-label="Primary">
      <div className="ap-sidebar__brand">
        <span className="ap-sidebar__mark"><MovaMark size={30} /></span>
        <div className="flex-grow-1 ap-sidebar__name"><MovaWordmark height={26} /></div>
        <button className="ap-icon-btn ap-hide-desktop" onClick={closeDrawer} aria-label="Close menu"><X size={18} /></button>
      </div>

      <nav className="ap-sidebar__scroll has-glider" ref={navRef}>
        <span className="ap-nav-glider" ref={gliderRef} aria-hidden="true" />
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
        <button className="btn btn-ghost btn-sm w-100 d-none d-lg-flex align-items-center justify-content-center gap-2 ap-tip" data-tip="Expand" onClick={toggle}>
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          <span className="ap-sidebar__collapse-label">Collapse</span>
        </button>
      </div>
    </aside>
  )
}
