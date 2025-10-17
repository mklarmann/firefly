/**
 * AuthWrapper component that conditionally shows login or main app.
 *
 * In single-user/bundled mode: Skip authentication
 * In multi-user mode: Require authentication
 */
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { LoginForm } from '@/components/login-form'
import { useAuthStore } from '@/stores/authStore'
import { isAuthRequired, setRuntimeConfig } from '@/config'
import { api } from '@/services/api'

interface AuthWrapperProps {
  children: ReactNode
}

export function AuthWrapper({ children }: AuthWrapperProps) {
  const { isAuthenticated } = useAuthStore()
  const [configLoaded, setConfigLoaded] = useState(false)
  const [configError, setConfigError] = useState<string | null>(null)

  // Fetch backend configuration on mount
  useEffect(() => {
    async function fetchConfig() {
      try {
        const config = await api.getConfig()
        setRuntimeConfig(config)
        setConfigLoaded(true)
      } catch (error) {
        console.error('[AuthWrapper] Failed to fetch backend config:', error)
        setConfigError('Failed to connect to backend')
        // Still mark as loaded to allow app to continue (with defaults)
        setConfigLoaded(true)
      }
    }
    fetchConfig()
  }, [])

  // Show loading state while fetching config
  if (!configLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading configuration...</p>
        </div>
      </div>
    )
  }

  // Show error if config fetch failed
  if (configError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <p className="text-red-600 mb-2">{configError}</p>
          <p className="text-gray-600">Please check that the backend is running.</p>
        </div>
      </div>
    )
  }

  // If auth is not required (single-user/bundled mode), show app directly
  if (!isAuthRequired()) {
    return <>{children}</>
  }

  // In multi-user mode, require authentication
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-full max-w-md">
          <LoginForm />
        </div>
      </div>
    )
  }

  // User is authenticated, show app
  return <>{children}</>
}
