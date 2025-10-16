/**
 * Main Application Entry Point with UI Switcher
 *
 * Allows toggling between:
 * - Classic UI: Full-featured drag-and-drop interface with pinning
 * - Modern UI: Router-based with sidebar navigation (Browser v1/v2/v3, Graph, etc.)
 */

import { RouterProvider } from 'react-router-dom'
import AppClassic from './AppClassic'
import { router } from './router'
import { BackendSettings } from './components/BackendSettings'
import { AuthWrapper } from './components/AuthWrapper'
import { UIProvider, useUI } from './contexts/UIContext'
import './index.css'

function AppContent() {
  const { uiMode } = useUI()

  return (
    <div className="relative">
      {/* Backend Settings Dialog */}
      <BackendSettings />

      {/* Render selected UI */}
      {uiMode === 'classic' ? <AppClassic /> : <RouterProvider router={router} />}
    </div>
  )
}

function App() {
  return (
    <AuthWrapper>
      <UIProvider>
        <AppContent />
      </UIProvider>
    </AuthWrapper>
  )
}

export default App
