/**
 * Authentication store using Zustand.
 *
 * Manages user authentication state, JWT tokens, and login/logout operations.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { api } from '@/services/api'

export interface User {
  user_id: number
  username: string
  email?: string
}

interface AuthState {
  // State
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null

  // Actions
  setUser: (user: User | null) => void
  setToken: (token: string | null) => void
  setError: (error: string | null) => void
  setLoading: (loading: boolean) => void
  login: (username: string, password: string) => Promise<void>
  register: (username: string, email: string, password: string) => Promise<void>
  logout: () => void
  clearError: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      // Initial state
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      // Set user and update isAuthenticated
      setUser: (user) => set({
        user,
        isAuthenticated: user !== null
      }),

      // Set token
      setToken: (token) => set({ token }),

      // Set error
      setError: (error) => set({ error }),

      // Set loading
      setLoading: (loading) => set({ isLoading: loading }),

      // Login
      login: async (username: string, password: string) => {
        set({ isLoading: true, error: null })

        try {
          const data = await api.login({ username, password })

          // Store token and user
          set({
            token: data.access_token,
            user: {
              user_id: data.user_id,
              username: data.username,
            },
            isAuthenticated: true,
            isLoading: false,
            error: null,
          })
        } catch (error: unknown) {
          // Extract user-friendly error message from API response
          let errorMessage = 'Login failed'

          // Check if it's an axios error with response data
          if (
            error &&
            typeof error === 'object' &&
            'response' in error &&
            error.response &&
            typeof error.response === 'object' &&
            'data' in error.response &&
            error.response.data &&
            typeof error.response.data === 'object' &&
            'detail' in error.response.data
          ) {
            // FastAPI returns errors in response.data.detail
            errorMessage = String(error.response.data.detail)
          } else if (error instanceof Error) {
            errorMessage = error.message
          }

          set({
            error: errorMessage,
            isLoading: false,
          })
          throw error
        }
      },

      // Register
      register: async (username: string, email: string, password: string) => {
        set({ isLoading: true, error: null })

        try {
          const data = await api.register({ username, email, password })

          // Store token and user (auto-login after registration)
          set({
            token: data.access_token,
            user: {
              user_id: data.user_id,
              username: data.username,
              email: email,
            },
            isAuthenticated: true,
            isLoading: false,
            error: null,
          })
        } catch (error: unknown) {
          // Extract user-friendly error message from API response
          let errorMessage = 'Registration failed'

          // Check if it's an axios error with response data
          if (
            error &&
            typeof error === 'object' &&
            'response' in error &&
            error.response &&
            typeof error.response === 'object' &&
            'data' in error.response &&
            error.response.data &&
            typeof error.response.data === 'object' &&
            'detail' in error.response.data
          ) {
            // FastAPI returns errors in response.data.detail
            errorMessage = String(error.response.data.detail)
          } else if (error instanceof Error) {
            errorMessage = error.message
          }

          set({
            error: errorMessage,
            isLoading: false,
          })
          throw error
        }
      },

      // Logout
      logout: () => {
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          error: null,
        })
      },

      // Clear error
      clearError: () => set({ error: null }),
    }),
    {
      name: 'auth-storage', // localStorage key
      partialize: (state) => ({
        // Only persist these fields
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)
