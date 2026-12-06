import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useRole } from '../store/selectors'
import { useUiStore } from '../store/uiStore'
import { rolesThatCan, ROLE_LABELS, MATRIX_ROWS } from '../lib/permissions'
import { RoleBadge } from '../components/ui/Badges'

/**
 * 403 — shown by route guards (RBAC) and by project-isolation checks.
 * Mirrors the backend rule: "Any access mismatch instantly returns 403 Forbidden."
 */
export default function ForbiddenPage({ action, message }) {
  const role = useRole()
  const openMatrix = useUiStore((s) => s.openMatrix)
  const needed = action ? rolesThatCan(action) : []
  const rule = MATRIX_ROWS.find((r) => r.action === action)

  return (
    <div className="ap-error">
      <div className="ap-error__icon"><ShieldAlert size={26} /></div>
      <div className="ap-error__code">403</div>
      <h2 className="mt-2">You don’t have access to this page</h2>
      <p className="mt-2">
        {message ?? (
          <>
            Your role doesn’t include <strong>{rule?.label ?? 'this action'}</strong>.
          </>
        )}
      </p>

      <div className="ap-card text-start mt-4">
        <div className="ap-card__body d-flex flex-column gap-2">
          <div className="d-flex justify-content-between align-items-center"><span className="text-muted-2">Signed in as</span><RoleBadge role={role} /></div>
          {needed.length > 0 && (
            <div className="d-flex justify-content-between align-items-center">
              <span className="text-muted-2">Allowed roles</span>
              <span className="d-flex gap-1 flex-wrap justify-content-end">{needed.map((r) => <RoleBadge key={r} role={r} />)}</span>
            </div>
          )}
          <div className="text-faint" style={{ fontSize: '0.78rem' }}>
            Tip: use the role switcher in the top bar to see this page as {needed.length ? needed.map((r) => ROLE_LABELS[r]).join(' / ') : 'another role'}.
          </div>
        </div>
      </div>

      <div className="d-flex gap-2 justify-content-center mt-4 flex-wrap">
        <Link to="/dashboard" className="btn btn-primary">Back to dashboard</Link>
        <button className="btn btn-outline-neutral" onClick={openMatrix}>View access matrix</button>
      </div>
    </div>
  )
}
