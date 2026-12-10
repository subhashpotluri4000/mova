import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MovaMark } from '../brand/Brand'
import { prefersReducedMotion, staggerIn } from '../../lib/motion'

const MIN_MS = 400 // the brand loader always plays this long when you change page
const MAX_MS = 8000 // never block a page longer than this, even if something is still loading
let firstPage = true // right after sign-in the app skeleton already played, so the first page skips the loader

/**
 * Wraps each page: shows the MOVA loader for a short moment, keeps it running while the page still has
 * loading placeholders (anything marked aria-busy="true" or a skeleton), then reveals the page with the rise-in animation.
 */
export default function PageFrame({ children }) {
  const ref = useRef(null)
  const [ready, setReady] = useState(() => firstPage || prefersReducedMotion())

  useEffect(() => {
    firstPage = false
    if (ready) return
    const t0 = performance.now()
    let timer
    const check = () => {
      const busy = ref.current?.querySelector('[aria-busy="true"], .ap-skeleton')
      if (!busy || performance.now() - t0 > MAX_MS) setReady(true)
      else timer = setTimeout(check, 80)
    }
    timer = setTimeout(check, MIN_MS)
    return () => clearTimeout(timer)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // every new page starts at the top (otherwise you land halfway down, where the last page was scrolled)
  useLayoutEffect(() => { if (!firstPage) window.scrollTo(0, 0) }, [])
  useLayoutEffect(() => { if (ready) staggerIn(ref.current) }, [ready])

  return (
    <>
      {!ready && (
        <div className="ap-pageload" role="status" aria-label="Loading page">
          <div className="ap-pageload__spin"><span className="ap-pageload__ring" /><MovaMark size={30} /></div>
        </div>
      )}
      <div ref={ref} className={`ap-page ${ready ? 'is-ready' : 'is-loading'}`} aria-hidden={!ready || undefined}>{children}</div>
    </>
  )
}
