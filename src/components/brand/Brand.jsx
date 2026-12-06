// MOVA brand: monogram tile + wordmark. One place to change the logo.
export const BRAND = { name: 'MOVA', tagline: 'Agency workspace', title: 'MOVA · Agency Operations & Client Collaboration' }

/** The "M" monogram, drawn as SVG so it stays crisp at any size. */
export function MovaMark({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 19V6.2c0-.5.6-.8 1-.4L12 12.6l6.5-6.8c.4-.4 1-.1 1 .4V19" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function MovaLogo() {
  return <div className="ap-sidebar__logo"><MovaMark size={19} /></div>
}

/** Wordmark text. `light` is for dark backgrounds (login hero). */
export function MovaWordmark({ light = false, size = '1.15rem' }) {
  return (
    <span className="ap-wordmark" style={{ fontSize: size, color: light ? '#fff' : 'var(--ap-text)' }}>MOVA</span>
  )
}
