import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '../../lib/motion'
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react'
import { useUiStore } from '../../store/uiStore'

// ── Toasts ───────────────────────────────────────────────────
const TOAST_ICONS = { success: CheckCircle2, info: Info, warning: AlertTriangle, danger: XCircle }

export function ToastHost() {
  const toasts = useUiStore((s) => s.toasts)
  const dismiss = useUiStore((s) => s.dismissToast)
  return (
    <div className="ap-toasts" aria-live="polite">
      {toasts.map((t) => {
        const Icon = TOAST_ICONS[t.tone] ?? Info
        return (
          <div key={t.id} className="ap-toast" role="status">
            <Icon size={18} className={`ap-toast__icon ap-toast__icon--${t.tone}`} />
            <div>
              <div className="ap-toast__title">{t.title}</div>
              {t.body && <div className="ap-toast__body">{t.body}</div>}
            </div>
            <button className="ap-toast__close" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <X size={16} />
            </button>
          </div>
        )
      })}
    </div>
  )
}

// ── Empty state ──────────────────────────────────────────────
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="ap-empty">
      {Icon && (
        <div className="ap-empty__icon">
          <Icon size={24} />
        </div>
      )}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  )
}

// ── Progress ─────────────────────────────────────────────────
export function ProgressBar({ value, tone }) {
  // Starts empty and fills to its value once it is on screen; later changes glide.
  const [w, setW] = useState(() => (prefersReducedMotion() ? value : 0))
  useEffect(() => {
    let b
    const a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setW(value)) })
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b) }
  }, [value])
  return (
    <div className="ap-progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className={`ap-progress__bar ${tone ? `ap-progress__bar--${tone}` : ''}`} style={{ width: `${w}%` }} />
    </div>
  )
}

// ── Skeleton ─────────────────────────────────────────────────
export const Skeleton = ({ w = '100%', h = 14, className = '' }) => (
  <div className={`ap-skeleton ${className}`} style={{ width: w, height: h }} />
)

// ── Tabs ─────────────────────────────────────────────────────
export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="ap-tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} className={`ap-tabs__tab ${value === t.value ? 'is-active' : ''}`} onClick={() => onChange(t.value)}>
          {t.label}
          {t.count !== undefined && <span className="ap-pill">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}
