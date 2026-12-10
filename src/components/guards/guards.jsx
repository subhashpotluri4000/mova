import { Navigate, useLocation } from 'react-router-dom'
import { useSessionStore } from '../../store/sessionStore'
import { useCan, useCurrentUser } from '../../store/selectors'
import ForbiddenPage from '../../pages/ForbiddenPage'
import { Skeleton } from '../ui/Feedback'

/** Inline permission check: <Can action={ACTIONS.LOG_TIME}><Button/></Can> */
export function Can({ action, children, fallback = null }) {
  return useCan(action) ? children : fallback
}

/** Redirects to /login when nobody is signed in. */
export function RequireAuth({ children }) {
  const user = useCurrentUser()
  const signedIn = useSessionStore((s) => s.userId)
  const ready = useSessionStore((s) => s.ready)
  const location = useLocation()
  if (!ready) {
    return (
      <div className="ap-boot" role="status" aria-label="Loading your workspace">
        <div className="ap-boot__side">
          <Skeleton w={110} h={26} className="mb-4" />
          {[70, 60, 80, 55, 65, 75].map((w, i) => <Skeleton key={i} w={`${w}%`} h={14} className="mb-3" />)}
        </div>
        <div className="ap-boot__main">
          <div className="ap-boot__top"><Skeleton w={220} h={32} /><Skeleton w={32} h={32} className="ms-auto rounded-circle" /></div>
          <Skeleton w="38%" h={26} className="mb-2" />
          <Skeleton w="24%" h={14} className="mb-4" />
          <div className="ap-boot__grid">{[0, 1, 2, 3].map((i) => <div key={i} className="ap-boot__card"><Skeleton w="50%" h={12} className="mb-3" /><Skeleton w="35%" h={26} /></div>)}</div>
          <div className="ap-boot__card ap-boot__card--big">{[90, 75, 82, 60].map((w, i) => <Skeleton key={i} w={`${w}%`} h={14} className="mb-3" />)}</div>
        </div>
      </div>
    )
  }
  if (!signedIn || !user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

/** Route-level RBAC guard — shows the 403 page instead of the content. */
export function RequireAccess({ action, children }) {
  const allowed = useCan(action)
  return allowed ? children : <ForbiddenPage action={action} />
}
