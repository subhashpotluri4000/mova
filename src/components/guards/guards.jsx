import { Navigate, useLocation } from 'react-router-dom'
import { useSessionStore } from '../../store/sessionStore'
import { useCan, useCurrentUser } from '../../store/selectors'
import ForbiddenPage from '../../pages/ForbiddenPage'
import { Skeleton } from '../ui/Feedback'
import { retryLoad, signOutAll } from '../../lib/auth'

/** Inline permission check: <Can action={ACTIONS.LOG_TIME}><Button/></Can> */
export function Can({ action, children, fallback = null }) {
  return useCan(action) ? children : fallback
}

/** Redirects to /login when nobody is signed in. */
export function RequireAuth({ children }) {
  const user = useCurrentUser()
  const signedIn = useSessionStore((s) => s.userId)
  const ready = useSessionStore((s) => s.ready)
  const loadError = useSessionStore((s) => s.loadError)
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
  if (loadError && !user) {
    // Signed in, but the workspace could not be loaded (usually a weak connection). Offer Try again instead of logging them out.
    return (
      <div className="d-flex align-items-center justify-content-center p-3" style={{ minHeight: '100vh' }}>
        <div className="ap-card p-4 text-center" style={{ maxWidth: 440 }}>
          <h2 className="fs-5 mb-2">We couldn’t load your workspace</h2>
          <p className="text-muted-2 mb-3">This is usually a weak or dropped connection. Your account is fine and you are still signed in.</p>
          <div className="d-flex gap-2 justify-content-center">
            <button className="btn btn-primary" onClick={retryLoad}>Try again</button>
            <button className="btn btn-outline-secondary" onClick={signOutAll}>Sign out</button>
          </div>
          <details className="mt-3 text-start"><summary className="text-faint" style={{ fontSize: '0.78rem', cursor: 'pointer' }}>Details for support</summary><code style={{ fontSize: '0.75rem', wordBreak: 'break-word' }}>{String(loadError)}</code></details>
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
