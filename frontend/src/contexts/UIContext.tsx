/**
 * UI Context for managing UI mode (classic vs modern)
 */

import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'

type UIMode = 'classic' | 'modern'

interface UIContextValue {
  uiMode: UIMode
  toggleUI: () => void
}

const UIContext = createContext<UIContextValue | undefined>(undefined)

export function UIProvider({ children }: { children: ReactNode }) {
  const [uiMode, setUiMode] = useState<UIMode>(() => {
    const saved = localStorage.getItem('ui-mode')
    return (saved === 'classic' || saved === 'modern') ? saved : 'modern'
  })

  useEffect(() => {
    localStorage.setItem('ui-mode', uiMode)
  }, [uiMode])

  const toggleUI = () => {
    setUiMode(prev => prev === 'classic' ? 'modern' : 'classic')
  }

  return (
    <UIContext.Provider value={{ uiMode, toggleUI }}>
      {children}
    </UIContext.Provider>
  )
}

export function useUI() {
  const context = useContext(UIContext)
  if (context === undefined) {
    throw new Error('useUI must be used within a UIProvider')
  }
  return context
}
