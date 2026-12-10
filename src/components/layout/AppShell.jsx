import { useEffect, useLayoutEffect, useRef } from 'react'
import { staggerIn } from '../../lib/motion'
import { Outlet, useLocation } from 'react-router-dom'
import { useUiStore } from '../../store/uiStore'
import Sidebar from './Sidebar'
import Topbar from './Topbar'
import BottomTabBar from './BottomTabBar'
import PermissionsMatrixModal from './PermissionsMatrixModal'
import { ToastHost } from '../ui/Feedback'

export default function AppShell() {
  const collapsed = useUiStore((s) => s.sidebarCollapsed)
  const drawerOpen = useUiStore((s) => s.drawerOpen)
  const closeDrawer = useUiStore((s) => s.closeDrawer)
  const { pathname } = useLocation()

  // Each new page: cards and rows rise in one after another (set up before the first paint, so nothing flickers)
  const contentRef = useRef(null)
  useLayoutEffect(() => { staggerIn(contentRef.current) }, [pathname])

  // Close the mobile drawer whenever the route changes
  useEffect(() => { closeDrawer() }, [pathname, closeDrawer])

  return (
    <div className={`ap-shell ${collapsed ? 'is-collapsed' : ''} ${drawerOpen ? 'is-drawer-open' : ''}`}>
      <Sidebar />
      <div className="ap-scrim" onClick={closeDrawer} aria-hidden="true" />
      <div className="ap-main">
        <Topbar />
        {/* key=pathname replays the soft page-in animation on navigation */}
        <main className="ap-content" key={pathname} ref={contentRef}>
          <Outlet />
        </main>
      </div>
      <BottomTabBar />
      <PermissionsMatrixModal />
      <ToastHost />
    </div>
  )
}
