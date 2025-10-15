/**
 * Custom Activity Node for React Flow Graph
 * Displays activity information in a card-based layout
 */
import { memo } from 'react'
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react'
import { Badge } from '@/components/ui/badge'

export interface ActivityNodeData extends Record<string, unknown> {
  label: string
  name: string
  location: string
  database: string
  code: string
  unit: string
  isCenter: boolean
  depth: number
  direction: 'input' | 'output' | 'center'
  productionAmount?: number
  onToggleCollapse?: (nodeId: string) => void
  onNodeClick?: (nodeId: string) => void
}

export type ActivityNodeType = Node<ActivityNodeData, 'activity'>

interface ActivityNodeProps extends NodeProps {
  data: ActivityNodeData
  id: string
}

const ActivityNode = memo(({ data, id }: ActivityNodeProps) => {
  const { name, isCenter, productionAmount, unit, onNodeClick } = data

  const handleClick = () => {
    if (onNodeClick) {
      onNodeClick(id)
    }
  }

  const style = {
    borderColor: isCenter ? '#3b82f6' : '#8b5cf6',
    backgroundColor: isCenter ? '#eff6ff' : '#ffffff',
    shadowColor: isCenter ? 'rgba(59, 130, 246, 0.3)' : 'rgba(139, 92, 246, 0.15)',
  }

  return (
    <div
      className="activity-node"
      onClick={handleClick}
      style={{
        minWidth: '180px',
        maxWidth: '220px',
        border: `2px solid ${style.borderColor}`,
        borderRadius: '6px',
        backgroundColor: style.backgroundColor,
        boxShadow: `0 2px 4px ${style.shadowColor}`,
        fontSize: '11px',
        transition: 'all 0.2s ease',
        cursor: 'pointer',
      }}
    >
      {/* Output Handle (Left side - where edges go OUT to downstream) */}
      <Handle
        type="source"
        position={Position.Left}
        isConnectable={true}
        style={{
          width: '12px',
          height: '12px',
          background: style.borderColor,
          border: '2px solid white',
          borderRadius: '50%',
          left: '-6px',
          cursor: 'crosshair',
          zIndex: 10,
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      />

      {/* Node Content - Compact */}
      <div className="p-2">
        {/* Center Badge */}
        {isCenter && (
          <div className="flex items-center justify-center mb-1">
            <Badge
              variant="default"
              className="text-xs font-semibold py-0 px-2"
              style={{ backgroundColor: style.borderColor }}
            >
              Center
            </Badge>
          </div>
        )}

        {/* Activity Name */}
        <div
          className="font-medium leading-snug text-center"
          style={{
            color: isCenter ? '#1e40af' : '#374151',
            fontSize: '11px',
          }}
          title={name}
        >
          {name.length > 50 ? `${name.substring(0, 50)}...` : name}
        </div>

        {/* Production Amount */}
        {productionAmount !== undefined && (
          <div
            className="text-center mt-1 font-semibold"
            style={{
              fontSize: '10px',
              color: '#059669',
            }}
          >
            {productionAmount.toFixed(2)} {unit}
          </div>
        )}
      </div>

      {/* Input Handle (Right side - where edges come IN from upstream) */}
      <Handle
        type="target"
        position={Position.Right}
        isConnectable={true}
        style={{
          width: '12px',
          height: '12px',
          background: style.borderColor,
          border: '2px solid white',
          borderRadius: '50%',
          right: '-6px',
          cursor: 'crosshair',
          zIndex: 10,
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  )
})

ActivityNode.displayName = 'ActivityNode'

export default ActivityNode
