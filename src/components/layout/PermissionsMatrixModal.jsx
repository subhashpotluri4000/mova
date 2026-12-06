import { Check, Minus, Filter } from 'lucide-react'
import Modal from '../ui/Modal'
import { MATRIX_ROWS, ROLES, ROLE_LABELS, matrixValue } from '../../lib/permissions'
import { useUiStore } from '../../store/uiStore'
import { useRole } from '../../store/selectors'

function Cell({ value, action, role }) {
  if (value === 'scoped') return <span className="ap-pill ap-pill--warning"><Filter size={11} />Scoped</span>
  if (action === 'VIDEO_JOIN' && role === 'CLIENT') return <Check size={17} color="var(--ap-success)" />
  return value ? <Check size={17} color="var(--ap-success)" /> : <Minus size={17} color="var(--ap-text-4)" />
}

/** Spec §4.1 rendered live — the current role's column is highlighted. */
export default function PermissionsMatrixModal() {
  const open = useUiStore((s) => s.matrixOpen)
  const close = useUiStore((s) => s.closeMatrix)
  const role = useRole()
  const roles = Object.keys(ROLES)
  return (
    <Modal open={open} onClose={close} size="lg" title="Access control matrix" subtitle="What each role can do. Your current role is highlighted.">
      <div className="table-responsive">
        <table className="ap-matrix">
          <thead>
            <tr>
              <th>System action</th>
              {roles.map((r) => <th key={r} className={r === role ? 'is-current' : ''}>{ROLE_LABELS[r]}</th>)}
            </tr>
          </thead>
          <tbody>
            {MATRIX_ROWS.map((row) => (
              <tr key={row.action}>
                <td>{row.label}</td>
                {roles.map((r) => (
                  <td key={r} className={r === role ? 'is-current' : ''}>
                    <Cell value={matrixValue(r, row.action)} action={row.action} role={r} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
  )
}
