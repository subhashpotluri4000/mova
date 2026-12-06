import { Navigate, useLocation } from 'react-router-dom'
import { useSessionStore } from '../../store/sessionStore'
import { useCan, useCurrentUser } from '../../store/selectors'
import ForbiddenPage from '../../pages/ForbiddenPage'

/** Inline permission check: <Can action={ACTIONS.LOG_TIME}><Button/></Can> */
export function Can({ action, children, fallback = null }) {
  return useCan(action) ? children : fallback
}

/** Redirects to /login when nobody is signed in. */
export function RequireAuth({ children }) {
  const user = useCurrentUser()
  const signedIn = useSessionStore((s) => s.userId)
  const location = useLocation()
  if (!signedIn || !user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

/** Route-level RBAC guard — shows the 403 page instead of the content. */
export function RequireAccess({ action, children }) {
  const allowed = useCan(action)
  return allowed ? children : <ForbiddenPage action={action} />
}
