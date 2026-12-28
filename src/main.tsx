import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { startView } from './store/viewSettings'
import { App } from './App'
import { hearInstallOffer } from './offline'
import { AppErrorBoundary } from './ui/ErrorScreen'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

startView(document.documentElement)
hearInstallOffer()
createRoot(root).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
