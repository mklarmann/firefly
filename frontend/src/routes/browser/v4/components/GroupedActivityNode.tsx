import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import { Layers, MapPin, Database, ChevronRight } from 'lucide-react'
import type { Activity } from '@/types/api'

interface ComponentActivity {
  database: string
  code: string
  name: string
  amount: number
}

interface GroupedActivityNodeData {
  activity: Activity & { _components?: ComponentActivity[] }
  amount: number
  label: string
  isMultiSelected?: boolean
}

interface GroupedActivityNodeProps {
  data: GroupedActivityNodeData
  selected?: boolean
}

export const GroupedActivityNode = memo(({ data, selected }: GroupedActivityNodeProps) => {
  const { activity, amount, isMultiSelected } = data
  const componentCount = activity._components?.length || 0

  return (
    <div
      className={`bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg shadow-lg border-2 transition-all ${
        isMultiSelected
          ? 'border-green-500 shadow-green-200 shadow-xl ring-4 ring-green-300'
          : selected
          ? 'border-emerald-500 shadow-emerald-200 shadow-xl'
          : 'border-emerald-300 hover:border-emerald-500'
      }`}
      style={{ minWidth: 280, maxWidth: 320 }}
    >
      {/* Input Handle (top) */}
      <Handle
        type="target"
        position={Position.Top}
        className="w-4 h-4 bg-emerald-500 border-2 border-white hover:scale-150 transition-transform cursor-crosshair"
        style={{ top: -8 }}
        isConnectable={true}
      />

      {/* Node Header */}
      <div className="bg-gradient-to-r from-emerald-500 to-green-500 px-3 py-2 border-b border-emerald-600">
        <div className="flex items-start gap-2">
          <Layers className="w-5 h-5 text-white flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="text-xs text-emerald-100 font-medium mb-0.5 flex items-center gap-1">
              <span>GROUPED ACTIVITY</span>
              <span className="px-1.5 py-0.5 bg-white/20 rounded text-[10px]">
                {componentCount} items
              </span>
            </div>
            <h3 className="font-semibold text-sm text-white leading-tight line-clamp-2">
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
          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded text-xs font-mono font-semibold">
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
        <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
          <Database className="w-3 h-3" />
          <span className="truncate">{activity.database}</span>
        </div>

        {/* Code */}
        <div className="text-xs text-gray-400 font-mono truncate" title={activity.code}>
          {activity.code}
        </div>

        {/* Click to View Hint */}
        <div className="pt-2 border-t border-emerald-200">
          <div className="flex items-center justify-between text-xs text-emerald-700">
            <span>Click to view composition</span>
            <ChevronRight className="w-3 h-3" />
          </div>
        </div>
      </div>

      {/* Output Handle (bottom) */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="w-4 h-4 bg-green-500 border-2 border-white hover:scale-150 transition-transform cursor-crosshair"
        style={{ bottom: -8 }}
        isConnectable={true}
      />

      {/* Selection Indicator */}
      {selected && (
        <div className="absolute -top-2 -right-2 w-4 h-4 bg-emerald-500 rounded-full flex items-center justify-center">
          <div className="w-2 h-2 bg-white rounded-full"></div>
        </div>
      )}

      {/* Grouped Badge */}
      <div className="absolute -top-2 -left-2 w-6 h-6 bg-gradient-to-br from-emerald-500 to-green-500 rounded-full flex items-center justify-center shadow-lg border-2 border-white">
        <Layers className="w-3 h-3 text-white" />
      </div>
    </div>
  )
})

GroupedActivityNode.displayName = 'GroupedActivityNode'
