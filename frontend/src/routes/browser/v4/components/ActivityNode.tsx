// @ts-nocheck - Type compatibility issues
import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import { Package, MapPin, Database } from 'lucide-react'
import type { Activity } from '@/types/api'

interface ActivityNodeData {
  activity: Activity
  amount: number
  label: string
  isMultiSelected?: boolean
}

interface ActivityNodeProps {
  data: ActivityNodeData
  selected?: boolean
}

export const ActivityNode = memo(({ data, selected }: ActivityNodeProps) => {
  const { activity, amount, isMultiSelected } = data

  return (
    <div
      className={`bg-white rounded-lg shadow-lg border-2 transition-all ${
        isMultiSelected
          ? 'border-green-500 shadow-green-200 shadow-xl ring-4 ring-green-300'
          : selected
          ? 'border-blue-500 shadow-blue-200 shadow-xl'
          : 'border-gray-300 hover:border-blue-400'
      }`}
      style={{ minWidth: 280, maxWidth: 320 }}
    >
      {/* Input Handle (top) */}
      <Handle
        type="target"
        position={Position.Top}
        className="w-4 h-4 bg-blue-500 border-2 border-white hover:scale-150 transition-transform cursor-crosshair"
        style={{ top: -8 }}
        isConnectable={true}
      />

      {/* Node Header */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 px-3 py-2 border-b">
        <div className="flex items-start gap-2">
          <Package className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm text-gray-900 leading-tight line-clamp-2">
              {activity.name}
            </h3>
          </div>
        </div>
      </div>

      {/* Node Body */}
      <div className="px-3 py-2 space-y-2">
        {/* Amount Badge */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-600 font-medium">Amount:</span>
          <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-xs font-mono font-semibold">
            {amount} {activity.unit}
          </span>
        </div>

        {/* Location */}
        {activity.location && (
          <div className="flex items-center gap-1.5 text-xs text-gray-600">
            <MapPin className="w-3 h-3" />
            <span>{activity.location}</span>
          </div>
        )}

        {/* Database */}
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <Database className="w-3 h-3" />
          <span className="truncate">{activity.database}</span>
        </div>

        {/* Code */}
        <div className="text-xs text-gray-400 font-mono truncate" title={activity.code}>
          {activity.code}
        </div>
      </div>

      {/* Output Handle (bottom) */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="w-4 h-4 bg-purple-500 border-2 border-white hover:scale-150 transition-transform cursor-crosshair"
        style={{ bottom: -8 }}
        isConnectable={true}
      />

      {/* Selection Indicator */}
      {selected && (
        <div className="absolute -top-2 -right-2 w-4 h-4 bg-blue-500 rounded-full flex items-center justify-center">
          <div className="w-2 h-2 bg-white rounded-full"></div>
        </div>
      )}
    </div>
  )
})

ActivityNode.displayName = 'ActivityNode'
