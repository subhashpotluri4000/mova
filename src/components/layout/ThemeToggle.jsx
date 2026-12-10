import { useEffect, useState } from 'react'
import { Sun, Moon } from 'lucide-react'
import { getThemeChoice, resolveTheme, setThemeChoice } from '../../lib/theme'

/** Sun / moon button next to the bell: flips between light and dark and remembers the choice on this device. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState(() => resolveTheme(getThemeChoice()))
  useEffect(() => {
    const sync = () => setTheme(resolveTheme(getThemeChoice()))
    window.addEventListener('mova-theme', sync)
    return () => window.removeEventListener('mova-theme', sync)
  }, [])
  const dark = theme === 'dark'
  return (
    <button type="button" className="ap-icon-btn ap-theme-toggle" onClick={() => setThemeChoice(dark ? 'light' : 'dark')} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
      <span className="ap-theme-toggle__icon" key={theme}>{dark ? <Sun size={19} /> : <Moon size={19} />}</span>
    </button>
  )
}
