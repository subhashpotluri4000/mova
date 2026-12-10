import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MovaMark } from '../brand/Brand'
import { staggerIn } from '../../lib/motion'

const SLOW_AFTER_MS = 250 // a page that is not ready after this long gets the brand loader
const MIN_SHOW_MS = 400 // once shown, the loader stays at least this long so it never flashes on and off
const MAX_MS = 8000 // never block a page longer than this

/**
 * Wraps each page. Pages open straight away with the rise-in animation. Only when a page is still loading
 * (it shows loading placeholders, or anything marked aria-busy="true") after a quarter of a second does the
 * MOVA loader appear, and it stays until the page is ready.
 */
export default function PageFrame({ children }) {
  const ref = useRef(null)
  const [loading, setLoading] = useState(false)

  // every new page starts at the top, and its cards rise in
  useLayoutEffect(() => { window.scrollTo(0, 0); staggerIn(ref.current) }, [])

  useEffect(() => {
    const t0 = performance.now()
    let timer
    let shownAt = 0
    const busy = () => !!ref.current?.querySelector('[aria-busy="true"], .ap-skeleton')
    const check = () => {
      const age = performance.now() - t0
      if (busy() && age < MAX_MS) {
        if (!shownAt) { shownAt = performance.now(); setLoading(true) }
        timer = setTimeout(check, 80)
      } else if (shownAt && performance.now() - shownAt < MIN_SHOW_MS) {
        timer = setTimeout(check, 80)
      } else {
        setLoading(false)
      }
    }
    timer = setTimeout(check, SLOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])

  return (
    <>
      {loading && (
        <div className="ap-pageload" role="status" aria-label="Loading page">
          <div className="ap-pageload__spin"><span className="ap-pageload__ring" /><MovaMark size={30} /></div>
        </div>
      )}
      <div ref={ref} className={`ap-page ${loading ? 'is-loading' : 'is-ready'}`} aria-hidden={loading || undefined}>{children}</div>
    </>
  )
}
