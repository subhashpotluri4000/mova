import { useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion } from '../../lib/motion'

// Splits "82%" into "", 82, "%". Only values with exactly one number are animated ("12h 30m" stays as it is).
function parse(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return { pre: '', num: value, dec: Number.isInteger(value) ? 0 : 1, post: '' }
  if (typeof value !== 'string') return null
  const nums = value.match(/\d+(?:\.\d+)?/g)
  if (!nums || nums.length !== 1) return null
  const m = value.match(/^(.*?)(\d+(?:\.\d+)?)(.*)$/)
  return { pre: m[1], num: parseFloat(m[2]), dec: (m[2].split('.')[1] ?? '').length, post: m[3] }
}

/**
 * Shows a number that counts up from 0 the first time it appears, and glides to the new value when it changes.
 * The text is written straight to the element each frame, so React doesn't re-render 60 times a second.
 */
export default function CountUp({ value, duration = 900 }) {
  const ref = useRef(null)
  const shown = useRef(0)
  const p = parse(value)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !p) return
    const write = (n) => { shown.current = n; el.textContent = p.pre + n.toFixed(p.dec) + p.post }
    const start = shown.current
    if (prefersReducedMotion() || start === p.num) { write(p.num); return }
    write(start)
    let raf, t0
    const step = (t) => {
      t0 ??= t
      const k = Math.min((t - t0) / duration, 1)
      write(start + (p.num - start) * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) return value
  return <span ref={ref} className="ap-countup" />
}
