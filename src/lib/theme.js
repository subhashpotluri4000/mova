// Light / dark / system theme. The choice is saved in this browser only (localStorage).
// The same logic also runs as a tiny script in index.html so the page never flashes the wrong colors on load.
const KEY = 'mova-theme'
export const THEMES = ['light', 'dark', 'system']

export function getThemeChoice() {
  try {
    const v = localStorage.getItem(KEY)
    return THEMES.includes(v) ? v : 'dark' // new visitors start in dark; they can switch any time
  } catch { return 'dark' }
}

const systemDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches

/** 'light' or 'dark', after resolving "system". */
export const resolveTheme = (choice = getThemeChoice()) => (choice === 'system' ? (systemDark() ? 'dark' : 'light') : choice)

export function applyTheme(choice = getThemeChoice()) {
  const t = resolveTheme(choice)
  const root = document.documentElement
  root.setAttribute('data-bs-theme', t)
  root.setAttribute('data-theme', t)
  root.style.colorScheme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0f1115' : '#FAFAF9')
}

export function setThemeChoice(choice) {
  if (!THEMES.includes(choice)) return
  try { localStorage.setItem(KEY, choice) } catch { /* private mode: the choice just won't be remembered */ }
  applyTheme(choice)
  window.dispatchEvent(new Event('mova-theme'))
}

/** Call once at start: apply the saved choice and follow the computer's setting while "system" is chosen. */
export function initTheme() {
  applyTheme()
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (getThemeChoice() === 'system') applyTheme() })
}
