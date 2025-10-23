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
  const [retryCount, setRetryCount] = useState(0)

  // Fetch backend configuration on mount with retry logic and exponential backoff
  useEffect(() => {
    const MAX_RETRIES = 8 // Try for ~30 seconds total (500ms + 1s + 2s + 4s + 8s + 8s + 8s + 8s = ~40s)
    const INITIAL_DELAY = 500 // Start with 500ms
    const MAX_DELAY = 8000 // Max 8 seconds between retries

    async function fetchConfigWithRetry(attempt: number = 0) {
      try {
        console.log(`[AuthWrapper] Attempting to fetch config (attempt ${attempt + 1}/${MAX_RETRIES})`)
        const config = await api.getConfig()
        setRuntimeConfig(config)
        setConfigLoaded(true)
        console.log('[AuthWrapper] Successfully connected to backend')
      } catch (error) {
        console.error(`[AuthWrapper] Failed to fetch backend config (attempt ${attempt + 1}):`, error)

        if (attempt < MAX_RETRIES - 1) {
          // Exponential backoff: 500ms, 1s, 2s, 4s, 8s, 8s, 8s, 8s (capped at MAX_DELAY)
          const delay = Math.min(INITIAL_DELAY * Math.pow(2, attempt), MAX_DELAY)
          console.log(`[AuthWrapper] Retrying in ${delay}ms...`)

          setRetryCount(attempt + 1)

          // Wait and retry
          setTimeout(() => {
            fetchConfigWithRetry(attempt + 1)
          }, delay)
        } else {
          // All retries exhausted
          console.error('[AuthWrapper] All retry attempts exhausted')
          setConfigError('Failed to connect to backend after multiple attempts')
          setConfigLoaded(true)
        }
      }
    }

    fetchConfigWithRetry()
  }, [])

  // Show loading state while fetching config
  if (!configLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto mb-4"></div>
          <p className="text-gray-600">Connecting to backend...</p>
          {retryCount > 0 && (
            <p className="text-sm text-gray-500 mt-2">
              Retry attempt {retryCount}/8
            </p>
          )}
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
