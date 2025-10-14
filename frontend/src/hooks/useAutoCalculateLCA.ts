/**
 * Custom hook for automatically calculating LCA on activity selection
 *
 * Features:
 * - Auto-fetches available methods
 * - Prefers ReCiPe method if available
 * - Calculates LCA automatically when activity changes
 * - Manages loading and error states
 */

import { useEffect, useState } from 'react'
import { api } from '@/services/api'
import { useAppStore } from '@/stores/appStore'
import type { Activity, Method, LCAResponse } from '@/types/api'

export function useAutoCalculateLCA(activity: Activity | null) {
  const { currentProject } = useAppStore()
  const [results, setResults] = useState<LCAResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedMethod, setSelectedMethod] = useState<Method | null>(null)

  useEffect(() => {
    if (!activity || !currentProject) {
      setResults(null)
      setError(null)
      setSelectedMethod(null)
      return
    }

    // Store activity in a const to satisfy TypeScript null checks
    const currentActivity = activity

    async function calculate() {
      try {
        setLoading(true)
        setError(null)

        // Get available methods
        const methods = await api.getMethods()

        if (methods.length === 0) {
          throw new Error('No LCA methods available')
        }

        // Find ReCiPe method or use first method
        const method = methods.find(m =>
          m.display_name.toLowerCase().includes('recipe')
        ) || methods[0]

        setSelectedMethod(method)

        // Calculate LCA
        const result = await api.calculateLCA({
          activity_database: currentActivity.database,
          activity_code: currentActivity.code,
          amount: 1,
          method: method.name,
          top_contributions: 10
        })

        setResults(result)
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Calculation failed'
        setError(errorMessage)
        console.error('LCA calculation error:', err)
      } finally {
        setLoading(false)
      }
    }

    calculate()
  }, [activity, currentProject])

  return { results, loading, error, selectedMethod }
}
