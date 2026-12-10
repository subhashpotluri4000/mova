// Small helpers shared by the animations. Everything respects the device's "reduce motion" setting.
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * Page entrance: cards, table rows and board columns rise in one after another.
 * Called once per page (right after it is put on screen, before the first paint), so later updates never re-animate.
 */
const RISE_SELECTOR = '.ap-page-header, .ap-filters, .ap-card, .ap-table tbody tr, .ap-col'
export function staggerIn(root, max = 24) {
  if (!root || prefersReducedMotion()) return
  let i = 0
  for (const el of root.querySelectorAll(RISE_SELECTOR)) {
    if (i >= max) break
    if (el.parentElement?.closest('.ap-rise')) continue // its parent already rises; don't animate twice
    el.style.setProperty('--ap-i', String(i++))
    el.classList.add('ap-rise')
  }
}
