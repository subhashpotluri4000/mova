import { useId, cloneElement } from 'react'

/** Label + control + hint/error. Wires up ids and aria so forms stay accessible. */
export default function Field({ label, required, hint, error, children, className = '' }) {
  const id = useId()
  const control = cloneElement(children, {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error || hint ? `${id}-msg` : undefined,
    className: `${children.props.className ?? ''} ${error ? 'is-invalid' : ''}`.trim(),
  })
  return (
    <div className={className}>
      <label htmlFor={id} className="form-label fw-600 mb-1">
        {label} {required && <span className="text-danger" aria-hidden="true">*</span>}
      </label>
      {control}
      {(error || hint) && (
        <div id={`${id}-msg`} className={error ? 'invalid-feedback d-block' : 'form-text'}>{error || hint}</div>
      )}
    </div>
  )
}
