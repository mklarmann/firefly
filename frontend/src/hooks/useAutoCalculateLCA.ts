/**
 * Custom hook for automatically calculating LCA on activity selection
 *
 * Features:
 * - Auto-fetches available methods
 * - Prefers IPCC 2013 GWP 100a (most widely used), then IPCC 2021, then ReCiPe
 * - Calculates LCA automatically when activity or method changes
 * - Manages loading and error states
 * - Allows manual method selection
 */

import { useEffect, useState } from 'react'
import { api } from '@/services/api'
import { useAppStore } from '@/stores/appStore'
import { findDefaultMethod, sortMethods } from '@/utils/lcaMethods'
import type { Activity, Method, LCAResponse } from '@/types/api'

export function useAutoCalculateLCA(activity: Activity | null, methodNameJson?: string) {
  const { currentProject } = useAppStore()
  const [results, setResults] = useState<LCAResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedMethod, setSelectedMethod] = useState<Method | null>(null)
  const [availableMethods, setAvailableMethods] = useState<Method[]>([])
  const [loadingMethods, setLoadingMethods] = useState(false)

  // Fetch available methods on mount
  useEffect(() => {
    if (!currentProject) return

    async function fetchMethods() {
      try {
        setLoadingMethods(true)
        const methods = await api.getMethods()
        // Sort methods to put recommended ones first
        const sortedMethods = sortMethods(methods)
        setAvailableMethods(sortedMethods)
      } catch (err) {
        console.error('Failed to fetch methods:', err)
        setError('Failed to load impact methods')
      } finally {
        setLoadingMethods(false)
      }
    }

    fetchMethods()
  }, [currentProject])

  // Calculate LCA when activity or method changes
  useEffect(() => {
    if (!activity || !currentProject || availableMethods.length === 0) {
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

        // Select method based on priority:
        // 1. User-provided methodNameJson
        // 2. Recommended default (IPCC 2013/2021 GWP 100a)
        // 3. ReCiPe method if available
        // 4. First available method
        let method: Method | undefined

        if (methodNameJson) {
          method = availableMethods.find(m => JSON.stringify(m.name) === methodNameJson)
        }

        if (!method) {
          // Try to find recommended default method
          const defaultMethod = findDefaultMethod(availableMethods)
          if (defaultMethod) {
            method = defaultMethod
          }
        }

        if (!method) {
          // Fallback to ReCiPe or first method
          method = availableMethods.find(m =>
            m.display_name.toLowerCase().includes('recipe')
          ) || availableMethods[0]
        }

        if (!method) {
          throw new Error('No LCA methods available')
        }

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
  }, [activity, methodNameJson, availableMethods, currentProject])

  return {
    results,
    loading: loading || loadingMethods,
    error,
    selectedMethod,
    availableMethods
  }
}
