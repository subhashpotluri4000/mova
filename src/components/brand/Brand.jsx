// MOVA brand: the logo files live in public/brand (vector SVG, sharp at any size). One place to change the logo.
export const BRAND = { name: 'MOVA', tagline: 'Agency workspace', title: 'MOVA · Agency Operations & Client Collaboration' }

/** The round icon (ring + cursor): sidebar when collapsed, favicon, small spaces. */
export function MovaMark({ size = 28 }) {
  return <img src="/brand/mova-mark.svg" width={size} height={size} alt="" aria-hidden="true" style={{ display: 'block', flexShrink: 0 }} />
}
export function MovaLogo({ size = 30 }) {
  return <MovaMark size={size} />
}

/** Full "mova." logo. `onDark` forces the white version (login screen); otherwise it follows light / dark mode. */
export function MovaWordmark({ onDark = false, height = 30 }) {
  const style = { height, width: 'auto', display: 'block' }
  if (onDark) return <img src="/brand/mova-logo-on-dark.svg" alt="MOVA" style={style} />
  return (
    <>
      <img src="/brand/mova-logo-on-light.svg" alt="MOVA" className="ap-logo--light" style={style} />
      <img src="/brand/mova-logo-on-dark.svg" alt="" aria-hidden="true" className="ap-logo--dark" style={style} />
    </>
  )
}
