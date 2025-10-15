import React, { useState } from 'react'
import { X, Package, Link as LinkIcon, ChevronRight } from 'lucide-react'
import type { Activity } from '@/types/api'

interface ActivityNodeData {
  activity: Activity
  amount: number
  label: string
}

type ReactFlowNode = {
  id: string
  type?: string
  position: { x: number; y: number }
  data: ActivityNodeData
  selected?: boolean
}

type ReactFlowEdge = {
  id: string
  source: string
  target: string
  type?: string
  animated?: boolean
  label?: string
  style?: Record<string, any>
  selected?: boolean
}

interface NodePropertiesPanelProps {
  node: ReactFlowNode
  edges: ReactFlowEdge[]
  onClose: () => void
  onUpdateNode: (nodeId: string, updates: Partial<ActivityNodeData>) => void
  onUpdateEdge: (edgeId: string, label: string) => void
}

export const NodePropertiesPanel: React.FC<NodePropertiesPanelProps> = ({
  node,
  edges,
  onClose,
  onUpdateNode,
  onUpdateEdge,
}) => {
  const [amount, setAmount] = useState(node.data.amount.toString())
  const [isMinimized, setIsMinimized] = useState(false)

  // Find connected edges
  const incomingEdges = edges.filter((e) => e.target === node.id)
  const outgoingEdges = edges.filter((e) => e.source === node.id)

  const handleAmountUpdate = () => {
    const newAmount = parseFloat(amount)
    if (!isNaN(newAmount) && newAmount > 0) {
      onUpdateNode(node.id, { amount: newAmount })
    }
  }

  const handleEdgeAmountUpdate = (edgeId: string, newAmount: string) => {
    const parsed = parseFloat(newAmount)
    if (!isNaN(parsed) && parsed > 0) {
      onUpdateEdge(edgeId, newAmount)
    }
  }

  if (isMinimized) {
    return (
      <div className="fixed right-4 bottom-4 z-50">
        <button
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-lg transition"
          title="Expand properties panel"
        >
          <Package className="w-4 h-4" />
          <span className="text-sm font-medium">Node Properties</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    )
  }

  return (
    <div className="fixed right-0 top-0 h-full w-96 bg-white border-l shadow-2xl flex flex-col z-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Package className="w-5 h-5" />
          <h2 className="font-semibold">Node Properties</h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsMinimized(true)}
            className="p-1 hover:bg-white/20 rounded transition"
            title="Minimize"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            onClick={onClose}
            className="p-1 hover:bg-white/20 rounded transition"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Activity Info */}
        <div>
          <h3 className="text-sm font-semibold text-gray-700 uppercase mb-2">
            Activity
          </h3>
          <div className="bg-gray-50 rounded-lg p-3 space-y-2">
            <div>
              <div className="text-xs text-gray-600">Name</div>
              <div className="font-medium text-gray-900">{node.data.activity.name}</div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <div className="text-gray-600">Location</div>
                <div className="font-medium">{node.data.activity.location}</div>
              </div>
              <div>
                <div className="text-gray-600">Unit</div>
                <div className="font-medium">{node.data.activity.unit}</div>
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-600">Database</div>
              <div className="text-sm font-mono text-gray-700">
                {node.data.activity.database}
              </div>
            </div>
            <div>
              <div className="text-xs text-gray-600">Code</div>
              <div className="text-xs font-mono text-gray-500">
                {node.data.activity.code}
              </div>
            </div>
          </div>
        </div>

        {/* Node Amount */}
        <div>
          <h3 className="text-sm font-semibold text-gray-700 uppercase mb-2">
            Production Amount
          </h3>
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              onBlur={handleAmountUpdate}
              step="0.01"
              min="0"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-600">{node.data.activity.unit}</span>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            The output amount produced by this activity
          </p>
        </div>

        {/* Incoming Connections */}
        {incomingEdges.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-gray-700 uppercase mb-2 flex items-center gap-2">
              <LinkIcon className="w-4 h-4" />
              Inputs ({incomingEdges.length})
            </h3>
            <div className="space-y-2">
              {incomingEdges.map((edge) => (
                <div
                  key={edge.id}
                  className="bg-blue-50 border border-blue-200 rounded-lg p-3"
                >
                  <div className="text-xs text-blue-600 font-medium mb-1">
                    From Node
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      defaultValue={edge.label?.toString() || '1.0'}
                      onChange={(e) => handleEdgeAmountUpdate(edge.id, e.target.value)}
                      step="0.01"
                      min="0"
                      className="w-24 px-2 py-1 text-sm border border-blue-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <span className="text-xs text-gray-600">units consumed</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Outgoing Connections */}
        {outgoingEdges.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-gray-700 uppercase mb-2 flex items-center gap-2">
              <LinkIcon className="w-4 h-4" />
              Outputs ({outgoingEdges.length})
            </h3>
            <div className="space-y-2">
              {outgoingEdges.map((edge) => (
                <div
                  key={edge.id}
                  className="bg-purple-50 border border-purple-200 rounded-lg p-3"
                >
                  <div className="text-xs text-purple-600 font-medium mb-1">
                    To Node
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      defaultValue={edge.label?.toString() || '1.0'}
                      onChange={(e) => handleEdgeAmountUpdate(edge.id, e.target.value)}
                      step="0.01"
                      min="0"
                      className="w-24 px-2 py-1 text-sm border border-purple-300 rounded focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <span className="text-xs text-gray-600">units used</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* No Connections Message */}
        {incomingEdges.length === 0 && outgoingEdges.length === 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <p className="text-sm text-amber-800">
              <strong>No connections yet.</strong>
            </p>
            <p className="text-xs text-amber-700 mt-1">
              Drag from this node's handle (colored circles) to another node to create an exchange
              relationship.
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t p-4 bg-gray-50">
        <div className="text-xs text-gray-600">
          <p className="mb-1">
            <strong>💡 Tip:</strong> Connections represent material or energy flows
            between activities.
          </p>
          <p>
            Adjust the amounts to define how much of each input is required to
            produce the output.
          </p>
        </div>
      </div>
    </div>
  )
}
