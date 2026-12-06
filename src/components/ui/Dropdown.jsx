import { useEffect, useRef, useState, useCallback } from 'react'

/**
 * Small accessible dropdown. No Bootstrap JS needed.
 *   <Dropdown trigger={({open}) => <button>…</button>}>
 *     {(close) => <DropdownItem onClick={close}>…</DropdownItem>}
 *   </Dropdown>
 */
export function Dropdown({ trigger, children, align = 'end', panelStyle, className = '' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className={`ap-dd ${className}`} ref={ref}>
      <span onClick={() => setOpen((o) => !o)} role="presentation" aria-expanded={open}>
        {trigger({ open })}
      </span>
      {open && (
        <div className={`ap-dd__panel ap-dd__panel--${align}`} style={panelStyle} role="menu">
          {typeof children === 'function' ? children(close) : children}
        </div>
      )}
    </div>
  )
}

export function DropdownItem({ icon: Icon, active, danger, children, ...props }) {
  return (
    <button type="button" role="menuitem" className={`ap-dd__item ${active ? 'is-active' : ''} ${danger ? 'ap-dd__item--danger' : ''}`} {...props}>
      {Icon && <Icon size={16} className="flex-shrink-0" />}
      <span className="flex-grow-1 ap-truncate">{children}</span>
    </button>
  )
}

export const DropdownSeparator = () => <div className="ap-dd__sep" />
export const DropdownHeading = ({ children }) => <div className="ap-dd__heading">{children}</div>
