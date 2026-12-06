import { useEffect, useRef } from 'react'

// Open modals, oldest first. Only the top-most one reacts to Escape (e.g. an Edit form opened over a task).
const stack = []
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export default function Modal({ open, onClose, title, subtitle, children, footer, size }) {
  const dialogRef = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose // always the latest handler, without re-running the effect below

  useEffect(() => {
    if (!open) return
    const token = {}
    stack.push(token)
    const prevActive = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && stack[stack.length - 1] === token && closeRef.current?.()
    document.addEventListener('keydown', onKey)
    return () => {
      stack.splice(stack.indexOf(token), 1)
      document.body.style.overflow = stack.length ? 'hidden' : prevOverflow
      document.removeEventListener('keydown', onKey)
      prevActive?.focus?.()
    }
  }, [open])

  if (!open) return null
  return createPortal(
    <div className="ap-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`ap-modal ${size === 'lg' ? 'ap-modal--lg' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={dialogRef}>
        <div className="ap-modal__head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="ap-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="ap-modal__body">{children}</div>
        {footer && <div className="ap-modal__foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/** Small yes/no dialog. tone="danger" paints the confirm button red. */
export function ConfirmModal({ open, onClose, onConfirm, title, children, confirmLabel = 'Confirm', tone = 'primary' }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button type="button" className="btn btn-outline-neutral" onClick={onClose}>Cancel</button>
          <button type="button" className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>{confirmLabel}</button>
        </>
      }
    >
      <div className="text-muted-2">{children}</div>
    </Modal>
  )
}
