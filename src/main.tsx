import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { AuthProvider } from './auth/AuthContext'
import { PresellProvider } from './catalog/PresellContext'
import { captureUtms } from './lib/utm'
import { SiteSettingsProvider } from './settings/SiteSettingsContext'

captureUtms()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SiteSettingsProvider>
        <PresellProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </PresellProvider>
      </SiteSettingsProvider>
    </BrowserRouter>
  </StrictMode>,
)
