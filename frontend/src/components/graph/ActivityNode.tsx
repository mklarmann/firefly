/**
 * Custom Activity Node for React Flow Graph
 * Displays activity information in a card-based layout
 */
import { memo } from 'react'
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react'
import { Badge } from '@/components/ui/badge'
import { ChevronRight } from 'lucide-react'

export interface ActivityNodeData extends Record<string, unknown> {
  label: string
  name: string
  location: string
  database: string
  code: string
  unit: string
  isCenter: boolean
  depth?: number // Optional to support manually added nodes
  direction: 'input' | 'output' | 'center'
  productionAmount?: number
  hasHiddenInputs?: boolean
  isBiosphere?: boolean
  onToggleCollapse?: (nodeId: string) => void
  onNodeClick?: (nodeId: string) => void
  onExpand?: (nodeId: string) => void
}

export type ActivityNodeType = Node<ActivityNodeData, 'activity'>

interface ActivityNodeProps extends NodeProps {
  data: ActivityNodeData
  id: string
}

const ActivityNode = memo(({ data, id }: ActivityNodeProps) => {
  const { name, location, isCenter, productionAmount, unit, hasHiddenInputs, isBiosphere, onNodeClick, onExpand } = data

  const handleClick = () => {
    // Only allow clicking non-biosphere nodes for details
    if (onNodeClick && !isBiosphere) {
      onNodeClick(id)
    }
  }

  const handleExpandClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (onExpand) {
      onExpand(id)
    }
  }

  // Different color schemes for biosphere vs technosphere nodes
  const style = isBiosphere ? {
    borderColor: '#10b981',  // Green for biosphere
    backgroundColor: '#ecfdf5',  // Light green background
    shadowColor: 'rgba(16, 185, 129, 0.2)',
    textColor: '#047857',  // Dark green text
  } : {
    borderColor: isCenter ? '#3b82f6' : '#8b5cf6',
    backgroundColor: isCenter ? '#eff6ff' : '#ffffff',
    shadowColor: isCenter ? 'rgba(59, 130, 246, 0.3)' : 'rgba(139, 92, 246, 0.15)',
    textColor: isCenter ? '#1e40af' : '#374151',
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
        position: 'relative',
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

        {/* Biosphere Badge */}
        {isBiosphere && (
          <div className="flex items-center justify-center mb-1">
            <Badge
              variant="default"
              className="text-xs font-semibold py-0 px-2"
              style={{ backgroundColor: style.borderColor, color: 'white' }}
            >
              Biosphere
            </Badge>
          </div>
        )}

        {/* Activity Name */}
        <div
          className="font-medium leading-snug text-center"
          style={{
            color: style.textColor,
            fontSize: '11px',
          }}
          title={name}
        >
          {name.length > 50 ? `${name.substring(0, 50)}...` : name}
        </div>

        {/* Location/Categories for biosphere */}
        {isBiosphere && location && location !== 'Biosphere' && (
          <div
            className="text-center mt-1 text-xs italic"
            style={{
              fontSize: '9px',
              color: style.textColor,
              opacity: 0.8,
            }}
          >
            {location.length > 40 ? `${location.substring(0, 40)}...` : location}
          </div>
        )}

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
      {/* Hide for biosphere nodes - they cannot have inputs */}
      {!isBiosphere && (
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
      )}

      {/* Expand Button - Shows when there are hidden inputs (not for biosphere nodes) */}
      {hasHiddenInputs && !isBiosphere && (
        <button
          onClick={handleExpandClick}
          className="expand-button"
          style={{
            position: 'absolute',
            right: '2px',
            top: '50%',
            transform: 'translateY(-50%)',
            width: '24px',
            height: '24px',
            borderRadius: '50%',
            backgroundColor: '#f59e0b',
            border: '2px solid white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            zIndex: 20,
            boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
            transition: 'all 0.2s ease',
          }}
          title="Expand to show more inputs"
          data-testid={`expand-node-${id}`}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#f97316'
            e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#f59e0b'
            e.currentTarget.style.transform = 'translateY(-50%) scale(1)'
          }}
        >
          <ChevronRight size={14} color="white" strokeWidth={3} />
        </button>
      )}
    </div>
  )
})

ActivityNode.displayName = 'ActivityNode'

export default ActivityNode
