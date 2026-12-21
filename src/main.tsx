import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { AuthProvider } from './auth/AuthContext'
import { PresellProvider } from './catalog/PresellContext'
import { ExpressLeadDrawer } from './components/ExpressLeadDrawer'
import { ExpressLeadProvider } from './conversion/ExpressLeadContext'
import { captureUtms } from './lib/utm'
import { SiteSettingsProvider } from './settings/SiteSettingsContext'

captureUtms()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <SiteSettingsProvider>
        <PresellProvider>
          <AuthProvider>
            <ExpressLeadProvider>
              <App />
              <ExpressLeadDrawer />
            </ExpressLeadProvider>
          </AuthProvider>
        </PresellProvider>
      </SiteSettingsProvider>
    </BrowserRouter>
  </StrictMode>,
)
