/**
 * Main Application Entry Point with UI Switcher
 *
 * Allows toggling between:
 * - Classic UI: Full-featured drag-and-drop interface with pinning
 * - Modern UI: Component-based with LCA calculations
 */

import { useState, useEffect } from 'react'
import AppClassic from './AppClassic'
import AppModern from './AppModern'
import './index.css'

function App() {
  // UI mode: 'classic' or 'modern'
  const [uiMode, setUiMode] = useState<'classic' | 'modern'>(() => {
    // Load from localStorage if available
    const saved = localStorage.getItem('ui-mode')
    return (saved === 'classic' || saved === 'modern') ? saved : 'modern'
  })

  // Save UI mode to localStorage when it changes
  useEffect(() => {
    localStorage.setItem('ui-mode', uiMode)
  }, [uiMode])

  const toggleUI = () => {
    setUiMode(prev => prev === 'classic' ? 'modern' : 'classic')
  }

  return (
    <div className="relative">
      {/* UI Switcher Button - Fixed position at top right */}
      <button
        onClick={toggleUI}
        className="fixed top-4 right-4 z-[100] px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white text-sm font-medium rounded-lg shadow-lg transition-all duration-200 flex items-center gap-2"
        title={`Switch to ${uiMode === 'classic' ? 'Modern' : 'Classic'} UI`}
      >
        <span className="text-lg">{uiMode === 'classic' ? '🎨' : '🎯'}</span>
        <span>{uiMode === 'classic' ? 'Modern UI' : 'Classic UI'}</span>
      </button>

      {/* Render selected UI */}
      {uiMode === 'classic' ? <AppClassic /> : <AppModern />}
    </div>
  )
}

export default App
