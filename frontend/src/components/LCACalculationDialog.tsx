/**
 * LCA Calculation Dialog Component
 *
 * Allows users to perform Life Cycle Assessment calculations on activities.
 * Users can select an amount and impact method, then calculate environmental impacts.
 */

import { useState, useEffect, useCallback } from 'react'
import { api } from '../services/api'
import { useAppStore } from '../stores/appStore'
import type { Activity, Method, LCAResponse } from '../types/api'

interface LCACalculationDialogProps {
  activity: Activity | null
  isOpen: boolean
  onClose: () => void
  onResultsReady: (results: LCAResponse) => void
}

export function LCACalculationDialog({
  activity,
  isOpen,
  onClose,
  onResultsReady,
}: LCACalculationDialogProps) {
  const { currentProject } = useAppStore()
  const [amount, setAmount] = useState<number>(1)
  const [methods, setMethods] = useState<Method[]>([])
  const [selectedMethod, setSelectedMethod] = useState<string>('')
  const [isLoading, setIsLoading] = useState(false)
  const [isCalculating, setIsCalculating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadMethods = useCallback(async () => {
    if (!currentProject) return

    setIsLoading(true)
    setError(null)
    try {
      const methodsList = await api.getMethods()
      setMethods(methodsList)
      if (methodsList.length > 0) {
        setSelectedMethod(methodsList[0].display_name)
      } else {
        setError('No LCIA methods found in this project. Please install impact assessment methods (e.g., ReCiPe, IPCC) to use LCA calculations.')
      }
    } catch (err) {
      console.error('Failed to load methods:', err)
      setError('Failed to load impact methods. See console for details.')
    } finally {
      setIsLoading(false)
    }
  }, [currentProject])

  // Load available methods when dialog opens
  useEffect(() => {
    if (isOpen && activity) {
      loadMethods()
    }
  }, [isOpen, activity, loadMethods])

  const handleCalculate = async () => {
    if (!activity || !selectedMethod || !currentProject) return

    setIsCalculating(true)
    setError(null)

    try {
      // Find the selected method object
      const method = methods.find(m => m.display_name === selectedMethod)
      if (!method) {
        throw new Error('Selected method not found')
      }

      const results = await api.calculateLCA({
        activity_database: activity.database,
        activity_code: activity.code,
        amount,
        method: method.name,
        top_contributions: 10,
      })

      onResultsReady(results)
      onClose()
    } catch (err: unknown) {
      console.error('LCA calculation failed:', err)
      const error = err as { response?: { data?: { detail?: string } }; message?: string }
      const errorMessage = error.response?.data?.detail || error.message || 'Calculation failed'
      setError(`Calculation failed: ${errorMessage}`)
    } finally {
      setIsCalculating(false)
    }
  }

  if (!isOpen || !activity) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto m-4">
        {/* Header */}
        <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Calculate LCA</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
            data-testid="close-lca-dialog"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4 space-y-6">
          {/* Activity Info */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Activity
            </label>
            <div className="text-sm text-gray-900 bg-gray-50 p-3 rounded border border-gray-200">
              <div className="font-medium">{activity.name}</div>
              <div className="text-gray-600 mt-1">
                {activity.location && <span>{activity.location} • </span>}
                <span>{activity.database}</span>
              </div>
            </div>
          </div>

          {/* Amount Input */}
          <div>
            <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-1">
              Amount
            </label>
            <div className="flex items-center gap-2">
              <input
                id="amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                step="0.01"
                min="0"
                className="flex-1 border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                data-testid="lca-amount-input"
              />
              <span className="text-sm text-gray-600 min-w-[80px]">{activity.unit}</span>
            </div>
          </div>

          {/* Method Selection */}
          <div>
            <label htmlFor="method" className="block text-sm font-medium text-gray-700 mb-1">
              Impact Assessment Method
            </label>
            {isLoading ? (
              <div className="text-sm text-gray-500 py-2">Loading methods...</div>
            ) : methods.length > 0 ? (
              <select
                id="method"
                value={selectedMethod}
                onChange={(e) => setSelectedMethod(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                data-testid="lca-method-select"
              >
                {methods.map((method) => (
                  <option key={method.display_name} value={method.display_name}>
                    {method.display_name} ({method.unit})
                  </option>
                ))}
              </select>
            ) : (
              <div className="text-sm text-amber-600 bg-amber-50 p-3 rounded border border-amber-200">
                {error || 'No impact methods available'}
              </div>
            )}
          </div>

          {/* Error Display */}
          {error && !isLoading && methods.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded p-3 text-sm text-red-700" data-testid="lca-error">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 px-6 py-4 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded"
            disabled={isCalculating}
          >
            Cancel
          </button>
          <button
            onClick={handleCalculate}
            disabled={isCalculating || methods.length === 0 || amount <= 0}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
            data-testid="calculate-lca-button"
          >
            {isCalculating ? (
              <>
                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Calculating...</span>
              </>
            ) : (
              'Calculate'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
