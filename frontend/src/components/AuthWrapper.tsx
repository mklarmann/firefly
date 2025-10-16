/**
 * AuthWrapper component that conditionally shows login or main app.
 *
 * In single-user/bundled mode: Skip authentication
 * In multi-user mode: Require authentication
 */
import type { ReactNode } from 'react'
import { LoginForm } from '@/components/login-form'
import { useAuthStore } from '@/stores/authStore'
import { isAuthRequired } from '@/config'

interface AuthWrapperProps {
  children: ReactNode
}

export function AuthWrapper({ children }: AuthWrapperProps) {
  const { isAuthenticated } = useAuthStore()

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
