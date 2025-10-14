/**
 * Editable Edge Component for React Flow
 * Allows inline editing of exchange amounts by clicking on the label
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import type { CSSProperties } from 'react'
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type EdgeProps,
  type Edge,
} from '@xyflow/react'
import { Check, X, Pencil, Trash2 } from 'lucide-react'

export interface EditableEdgeData extends Record<string, unknown> {
  amount: number
  unit: string
  onAmountChange?: (edgeId: string, newAmount: number) => void
  onDelete?: (edgeId: string) => void
}

export type EditableEdgeType = Edge<EditableEdgeData, 'editable'>

interface EditableEdgePropsCustom extends EdgeProps {
  data: EditableEdgeData
  id: string
  style?: CSSProperties
}

export function EditableEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  data,
}: EditableEdgePropsCustom) {
  const edgeData = data
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState(edgeData.amount?.toString() || '0')
  const [isHovered, setIsHovered] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  })

  // Focus input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  const handleLabelClick = useCallback(() => {
    setIsEditing(true)
    setEditValue(edgeData.amount?.toString() || '0')
  }, [edgeData.amount])

  const handleSave = useCallback(() => {
    const newAmount = parseFloat(editValue)
    if (!isNaN(newAmount) && newAmount !== edgeData.amount && edgeData.onAmountChange) {
      edgeData.onAmountChange(id, newAmount)
    }
    setIsEditing(false)
  }, [editValue, edgeData, id])

  const handleCancel = useCallback(() => {
    setEditValue(edgeData.amount?.toString() || '0')
    setIsEditing(false)
  }, [edgeData.amount])

  const handleDelete = useCallback(() => {
    if (edgeData.onDelete && window.confirm('Delete this exchange? This action cannot be undone.')) {
      edgeData.onDelete(id)
    }
    setIsEditing(false)
  }, [edgeData, id])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleSave()
      } else if (e.key === 'Escape') {
        handleCancel()
      }
    },
    [handleSave, handleCancel]
  )

  return (
    <>
      <BaseEdge path={edgePath} style={style} />
      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: 'all',
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {isEditing ? (
            // Edit mode
            <div className="flex items-center gap-1 bg-white dark:bg-gray-800 border-2 border-blue-500 rounded px-2 py-1 shadow-lg">
              <input
                ref={inputRef}
                type="number"
                step="any"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={handleKeyDown}
                className="w-20 px-1 py-0.5 text-xs font-medium border rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                data-testid={`edge-amount-input-${id}`}
              />
              <span className="text-xs text-muted-foreground">{edgeData.unit}</span>
              <div className="flex items-center gap-0.5 border-l pl-1 ml-0.5">
                <button
                  onClick={handleSave}
                  className="p-0.5 hover:bg-green-100 dark:hover:bg-green-900 rounded transition-colors"
                  title="Save (Enter)"
                  data-testid={`edge-amount-save-${id}`}
                >
                  <Check className="h-3 w-3 text-green-600 dark:text-green-400" />
                </button>
                <button
                  onClick={handleCancel}
                  className="p-0.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
                  title="Cancel (Esc)"
                  data-testid={`edge-amount-cancel-${id}`}
                >
                  <X className="h-3 w-3 text-gray-600 dark:text-gray-400" />
                </button>
                {edgeData.onDelete && (
                  <button
                    onClick={handleDelete}
                    className="p-0.5 hover:bg-red-100 dark:hover:bg-red-900 rounded transition-colors"
                    title="Delete Exchange"
                    data-testid={`edge-delete-${id}`}
                  >
                    <Trash2 className="h-3 w-3 text-red-600 dark:text-red-400" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            // Display mode
            <div
              onClick={handleLabelClick}
              className="flex items-center gap-1 bg-white dark:bg-gray-800 border rounded px-2 py-1 shadow-sm cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950 hover:border-blue-400 transition-all"
              style={{
                fontSize: '11px',
                fontWeight: 500,
              }}
              title="Click to edit amount"
              data-testid={`edge-amount-label-${id}`}
            >
              <span className="text-gray-700 dark:text-gray-300">
                {edgeData.amount?.toFixed(2)} {edgeData.unit}
              </span>
              {isHovered && (
                <Pencil className="h-3 w-3 text-blue-500 ml-1" />
              )}
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  )
}

export default EditableEdge
