// "New version" check. When I publish an update, people who already have MOVA open keep running the old version
// until they refresh. This notices the update: it asks the server for the page every few minutes and compares the
// name of the main script (it changes with every new build). If it changed, the app reloads itself the next time
// the person comes back to the tab (so nobody loses what they are typing), and shows a short heads-up before that.
import { useUiStore } from '../store/uiStore'

const currentScript = () => document.querySelector('script[type="module"][src*="/assets/"]')?.getAttribute('src') ?? null
let updateReady = false
let told = false

async function check() {
  const mine = currentScript()
  if (!mine) return // dev mode / no built script: nothing to compare
  try {
    const res = await fetch('/index.html', { cache: 'no-store' })
    const html = await res.text()
    const latest = html.match(/<script[^>]*type="module"[^>]*src="([^"]*\/assets\/[^"]+)"/)?.[1]
    if (latest && latest !== mine) {
      updateReady = true
      if (!told) {
        told = true
        useUiStore.getState().pushToast({ title: 'MOVA was just updated', body: 'The new version loads automatically when you come back to this tab.', tone: 'info', duration: 8000 })
      }
    }
  } catch { /* offline: try again later */ }
}

export function initUpdateCheck() {
  if (import.meta.env?.DEV) return
  setInterval(check, 5 * 60 * 1000)
  let hiddenAt = 0
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return }
    await check()
    if (updateReady && hiddenAt && Date.now() - hiddenAt > 3000) window.location.reload()
  })
}
