import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import './design/main.scss'
import App from './app/App'
import { initAuth } from './lib/auth'
import { initTheme } from './lib/theme'

initTheme()
initAuth()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
