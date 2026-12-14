import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
// Fonturi locale (merg offline). Doar subseturile latin + latin-ext (diacritice românești).
// Orbitron nu are diacritice → doar pentru logo; titlurile folosesc Rajdhani (are ș, ț, ă).
import '@fontsource/orbitron/latin-700.css'
import '@fontsource/rajdhani/latin-600.css'
import '@fontsource/rajdhani/latin-ext-600.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-ext-400.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-ext-600.css'
import './index.css'
import App from './App'
import { ReposProvider } from './data'

// Service worker: aplicația merge offline și se actualizează singură
// (în previzualizarea din Claude service worker-ele sunt blocate → VITE_NO_SW)
if (!import.meta.env.VITE_NO_SW && 'serviceWorker' in navigator) registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* HashRouter: URL-uri de forma #/taskuri → fără 404 pe GitHub Pages */}
    <ReposProvider>
      <HashRouter>
        <App />
      </HashRouter>
    </ReposProvider>
  </StrictMode>,
)
