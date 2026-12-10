import { useEffect } from 'react'
import PageFrame from './PageFrame'
import TooltipLayer from './TooltipLayer'
import ErrorBoundary from '../ErrorBoundary'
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

  // Switching conversations inside Chat is not a page change: no loader, no reload of the chat screen.
  const pageKey = pathname.startsWith('/chat') ? '/chat' : pathname

  // Close the mobile drawer whenever the route changes
  useEffect(() => { closeDrawer() }, [pathname, closeDrawer])

  return (
    <div className={`ap-shell ${collapsed ? 'is-collapsed' : ''} ${drawerOpen ? 'is-drawer-open' : ''}`}>
      <Sidebar />
      <div className="ap-scrim" onClick={closeDrawer} aria-hidden="true" />
      <div className="ap-main">
        <Topbar />
        {/* a new page = a fresh frame: short brand loader, then the page rises in */}
        <main className="ap-content" key={pageKey}>
          <ErrorBoundary resetKey={pageKey}><PageFrame><Outlet /></PageFrame></ErrorBoundary>
        </main>
      </div>
      <BottomTabBar />
      <PermissionsMatrixModal />
      <ToastHost />
      <TooltipLayer />
    </div>
  )
}
