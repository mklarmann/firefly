/**
 * LCA Results Dialog Component
 *
 * Displays the results of an LCA calculation including:
 * - Total environmental impact score
 * - Top contributing activities
 * - Contribution percentages
 */

import type { LCAResponse } from '../types/api'

interface LCAResultsDialogProps {
  results: LCAResponse | null
  isOpen: boolean
  onClose: () => void
}

export function LCAResultsDialog({
  results,
  isOpen,
  onClose,
}: LCAResultsDialogProps) {
  if (!isOpen || !results) return null

  const { functional_unit, method, results: lcaResults, contributions } = results

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto m-4">
        {/* Header */}
        <div className="border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 bg-white">
          <h2 className="text-xl font-semibold text-gray-900">LCA Results</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
            data-testid="close-results-dialog"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4 space-y-6">
          {/* Functional Unit Info */}
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
            <h3 className="text-sm font-medium text-gray-700 mb-2">Functional Unit</h3>
            <div className="text-sm">
              <span className="font-semibold text-gray-900">
                {functional_unit.amount} {functional_unit.unit}
              </span>
              <span className="text-gray-600"> of </span>
              <span className="font-medium text-gray-900">{functional_unit.activity_name}</span>
            </div>
          </div>

          {/* Impact Method */}
          <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
            <h3 className="text-sm font-medium text-gray-700 mb-2">Impact Method</h3>
            <div className="text-sm">
              <div className="font-medium text-gray-900">{method.display_name}</div>
              {method.description && (
                <div className="text-gray-600 mt-1 text-xs">{method.description}</div>
              )}
            </div>
          </div>

          {/* Total Impact Score */}
          <div className="bg-blue-50 rounded-lg p-6 border border-blue-200">
            <h3 className="text-sm font-medium text-blue-900 mb-2">Total Environmental Impact</h3>
            <div className="text-3xl font-bold text-blue-700" data-testid="total-impact-score">
              {lcaResults.total_score.toExponential(3)}
            </div>
            <div className="text-sm text-blue-600 mt-1">{method.unit}</div>
          </div>

          {/* Contribution Analysis */}
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Top Contributing Activities
            </h3>

            {contributions.length > 0 ? (
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                        Rank
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                        Activity
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                        Location
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
                        Contribution
                      </th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
                        Percentage
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {contributions.map((contrib, index) => (
                      <tr
                        key={`${contrib.database}-${contrib.activity_key[1]}`}
                        className="hover:bg-gray-50"
                        data-testid="contribution-row"
                      >
                        <td className="px-4 py-3 text-sm text-gray-500">
                          {index + 1}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <div className="font-medium text-gray-900">{contrib.activity_name}</div>
                          <div className="text-gray-500 text-xs">{contrib.database}</div>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {contrib.location || '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-right font-mono">
                          {contrib.contribution.toExponential(2)}
                        </td>
                        <td className="px-4 py-3 text-sm text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="flex-1 max-w-[100px] bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-blue-600 h-2 rounded-full"
                                style={{ width: `${Math.min(Math.abs(contrib.contribution_percent), 100)}%` }}
                              />
                            </div>
                            <span className="font-medium text-gray-900 min-w-[50px]">
                              {Math.abs(contrib.contribution_percent).toFixed(1)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                No significant contributions found
              </div>
            )}
          </div>

          {/* Info Note */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex gap-3">
              <svg className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <div className="text-sm text-amber-800">
                <p className="font-medium mb-1">Understanding the Results</p>
                <ul className="list-disc list-inside space-y-1 text-amber-700">
                  <li>The total score represents the overall environmental impact</li>
                  <li>Contributing activities show which processes have the largest impact</li>
                  <li>Percentage indicates relative contribution to the total</li>
                  <li>Scientific notation (e.g., 1.23e-5) is used for very small or large numbers</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 px-6 py-4 flex justify-end bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
