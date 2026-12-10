import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// One tooltip for the whole app. It shows a small hint bubble for icon-only buttons (their aria-label),
// anything with a title, and anything with data-tip. Buttons that already show their words get no bubble.
// Mouse and keyboard only: on touch screens the bubbles never appear.
const SEL = '[data-tip]:not(.ap-tip), [title], button[aria-label], a[aria-label], [role="button"][aria-label]'
const SHOW_DELAY = 350

function tipText(el) {
  const own = el.getAttribute('data-tip') || el.getAttribute('data-ap-title') || el.getAttribute('title')
  if (own) return own
  const label = el.getAttribute('aria-label')
  if (!label) return ''
  return el.textContent.trim() ? '' : label // the button already says it in words
}

export default function TooltipLayer() {
  const [tip, setTip] = useState(null) // { text, x, top, bottom, below }
  const bubble = useRef(null)

  useEffect(() => {
    if (window.matchMedia?.('(hover: none)').matches) return
    let timer = 0
    let current = null
    let lastHide = 0
    const restoreTitle = (el) => {
      const t = el?.getAttribute('data-ap-title')
      if (t != null) { el.setAttribute('title', t); el.removeAttribute('data-ap-title') }
    }
    const hide = () => {
      clearTimeout(timer)
      if (current) { restoreTitle(current); current = null; lastHide = performance.now() }
      setTip(null)
    }
    const open = (el) => {
      const text = tipText(el)
      if (!text) return
      // stop the browser's own slow grey tooltip from also appearing
      const t = el.getAttribute('title')
      if (t) { el.setAttribute('data-ap-title', t); el.removeAttribute('title') }
      current = el
      const show = () => {
        if (current !== el || !el.isConnected) return
        const r = el.getBoundingClientRect()
        setTip({ text, x: r.left + r.width / 2, top: r.top, bottom: r.bottom, below: r.top < 48 })
      }
      // moving quickly from one icon to the next shows the next hint straight away
      clearTimeout(timer)
      timer = setTimeout(show, performance.now() - lastHide < 300 ? 0 : SHOW_DELAY)
    }
    const over = (e) => {
      const el = e.target.closest?.(SEL)
      if (el === current) return
      hide()
      if (el && !el.closest('.ap-tooltip')) open(el)
    }
    const focus = (e) => {
      const el = e.target.closest?.(SEL)
      if (el && el.matches(':focus-visible')) { hide(); open(el) }
    }
    document.addEventListener('mouseover', over)
    document.addEventListener('focusin', focus)
    document.addEventListener('focusout', hide)
    document.addEventListener('mousedown', hide, true)
    document.addEventListener('keydown', hide, true)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('blur', hide)
    return () => {
      hide()
      document.removeEventListener('mouseover', over)
      document.removeEventListener('focusin', focus)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('mousedown', hide, true)
      document.removeEventListener('keydown', hide, true)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('blur', hide)
    }
  }, [])

  // keep the bubble inside the screen edges
  useLayoutEffect(() => {
    const b = bubble.current
    if (!b || !tip) return
    const w = b.offsetWidth
    const left = Math.min(Math.max(tip.x - w / 2, 8), window.innerWidth - w - 8)
    b.style.left = `${left}px`
    b.style.setProperty('--ap-tip-arrow', `${tip.x - left}px`)
  }, [tip])

  if (!tip) return null
  return (
    <div ref={bubble} className={`ap-tooltip ${tip.below ? 'is-below' : ''}`} role="tooltip"
      style={tip.below ? { top: tip.bottom + 8 } : { top: tip.top - 8 }}>
      {tip.text}
    </div>
  )
}
