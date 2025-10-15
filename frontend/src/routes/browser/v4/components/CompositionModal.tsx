import React, { useState } from 'react'
import { Layers, ArrowRight, Edit2 } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Activity } from '@/types/api'
import type { Edge as ReactFlowEdge, Node as ReactFlowNode } from '@xyflow/react'

interface ComponentActivity {
  database: string
  code: string
  name: string
  amount?: number
}

interface ActivityNodeData {
  activity: Activity & { _components?: ComponentActivity[] }
  amount: number
  label: string
  [key: string]: unknown
}

type CustomReactFlowNode = ReactFlowNode & {
  data: ActivityNodeData
}

interface CompositionModalProps {
  isOpen: boolean
  onClose: () => void
  groupedActivity: Activity & { _components?: ComponentActivity[] }
  groupedNodeId?: string
  edges?: ReactFlowEdge[]
  nodes?: CustomReactFlowNode[]
  onSaveFlows?: (amounts: Record<string, number>) => void
}

export const CompositionModal: React.FC<CompositionModalProps> = ({
  isOpen,
  onClose,
  groupedActivity,
  groupedNodeId,
  edges,
  nodes,
  onSaveFlows,
}) => {
  const components = (groupedActivity._components || []) as ComponentActivity[]

  // Initialize amounts from edges first (current visual state), fallback to component data
  const [amounts, setAmounts] = useState<Record<string, number>>(() => {
    const initialAmounts: Record<string, number> = {}

    components.forEach((comp) => {
      const key = `${comp.database}-${comp.code}`

      // Try to get amount from edges first (current value in the visual graph)
      if (edges && nodes && groupedNodeId) {
        const edge = edges.find(e =>
          e.target === groupedNodeId &&
          nodes.some(n =>
            n.id === e.source &&
            n.data.activity.database === comp.database &&
            n.data.activity.code === comp.code
          )
        )

        if (edge && edge.label) {
          const edgeAmount = parseFloat(edge.label as string)
          if (!isNaN(edgeAmount)) {
            initialAmounts[key] = edgeAmount
            return // Use edge value as source of truth
          }
        }
      }

      // Fallback to component amount
      initialAmounts[key] = comp.amount || 1.0
    })

    return initialAmounts
  })

  const handleAmountChange = (key: string, value: string) => {
    const parsed = parseFloat(value)
    if (!isNaN(parsed) && parsed > 0) {
      setAmounts((prev) => ({ ...prev, [key]: parsed }))
    }
  }

  const handleSaveFlows = () => {
    console.log('Saving flows for', groupedActivity.name, amounts)

    if (onSaveFlows) {
      onSaveFlows(amounts)
    }

    alert('Flow amounts saved!')
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-emerald-600" />
            Composition: {groupedActivity.name}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4">
          {/* Grouped Activity Header */}
          <div className="bg-gradient-to-br from-emerald-50 to-green-50 border-2 border-emerald-300 rounded-lg p-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs text-emerald-600 font-semibold uppercase mb-1">
                  Grouped Activity
                </div>
                <h3 className="text-lg font-bold text-gray-900">{groupedActivity.name}</h3>
                <div className="mt-2 flex items-center gap-4 text-sm text-gray-600">
                  <span>📍 {groupedActivity.location}</span>
                  <span>📦 {groupedActivity.unit}</span>
                  <span>🗄️ {groupedActivity.database}</span>
                </div>
              </div>
              <div className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded font-mono text-sm">
                1.0 {groupedActivity.unit}
              </div>
            </div>
          </div>

          {/* Flow Arrow */}
          <div className="flex items-center justify-center">
            <div className="flex items-center gap-2 text-gray-400">
              <div className="h-px w-12 bg-gray-300"></div>
              <ArrowRight className="w-5 h-5" />
              <div className="h-px w-12 bg-gray-300"></div>
            </div>
          </div>

          {/* Component Activities */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700 uppercase">
                Component Activities ({components.length})
              </h3>
              <button
                onClick={handleSaveFlows}
                className="flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded transition text-sm"
              >
                <Edit2 className="w-3 h-3" />
                Save Flows
              </button>
            </div>

            {components.length === 0 ? (
              <div className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                <p className="text-gray-500">No component activities found</p>
              </div>
            ) : (
              <div className="space-y-3">
                {components.map((comp, idx) => {
                  const key = `${comp.database}-${comp.code}`
                  return (
                    <div
                      key={idx}
                      className="bg-white border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0 w-8 h-8 bg-blue-100 text-blue-700 rounded flex items-center justify-center font-semibold text-sm">
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-gray-900 mb-1">{comp.name}</h4>
                          <div className="flex items-center gap-3 text-xs text-gray-600">
                            <span className="font-mono">{comp.code}</span>
                            <span>•</span>
                            <span>{comp.database}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-gray-600 whitespace-nowrap">
                            Flow amount:
                          </label>
                          <input
                            type="number"
                            value={amounts[key] || 1.0}
                            onChange={(e) => handleAmountChange(key, e.target.value)}
                            step="0.01"
                            min="0"
                            className="w-20 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Info Box */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-blue-800">
              <strong>💡 About Flows:</strong> The flow amounts define how much of each
              component activity is required to produce 1.0 {groupedActivity.unit} of the
              grouped activity "{groupedActivity.name}".
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t">
          <p className="text-xs text-gray-500">
            Components from: {[...new Set(components.map((c) => c.database))].join(', ')}
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
          >
            Close
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
