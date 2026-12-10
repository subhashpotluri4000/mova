import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import './design/main.scss'
import App from './app/App'
import ErrorBoundary from './components/ErrorBoundary'
import { initAuth } from './lib/auth'
import { initTheme } from './lib/theme'
import { initUpdateCheck } from './lib/updateCheck'

initTheme()
initAuth()
initUpdateCheck()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary full><App /></ErrorBoundary>
  </StrictMode>,
)
