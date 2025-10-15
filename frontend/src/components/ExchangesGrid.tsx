/**
 * ExchangesGrid Component
 *
 * High-performance canvas-based grid for displaying input/output flows
 * Uses @rowsncolumns/grid with React Konva for custom cell rendering
 * Supports inline editing of amount and unit values with single-click activation
 *
 * Features:
 * - Click once on Amount or Unit cells to edit
 * - Resizable columns: drag column borders in header to resize
 * - Visual indicators: light blue background for editable cells, blue border when editing
 * - Keyboard shortcuts: Enter to save, Escape to cancel
 * - Auto-focus and select text when editing starts
 */

import { useRef, useState, useCallback, useEffect } from 'react'
import { Grid, type GridRef } from '@rowsncolumns/grid'
import { Group, Rect, Text } from 'react-konva'
import type { Exchange } from '@/types/api'
import type { RendererProps } from '@rowsncolumns/grid/dist/Grid'
import { formatExchangeAmount } from '@/utils/formatNumber'

// Extended exchange type with runtime type property
type ExchangeWithType = Exchange & {
  type?: 'production' | 'technosphere' | 'biosphere'
}

interface ExchangesGridProps {
  exchanges: Exchange[]
  type: 'production' | 'technosphere' | 'biosphere'
  onRemoveExchange?: (index: number) => void
  onUpdateExchange?: (index: number, field: 'amount' | 'unit', value: string | number) => void
  height?: number
  isActive?: boolean
  onFocus?: () => void
}

const HEADER_HEIGHT = 35
const ROW_HEIGHT = 45
const DEFAULT_COLUMN_WIDTHS = [40, 300, 120, 100, 120] // remove, name, amount, unit, location

export function ExchangesGrid({
  exchanges,
  type,
  onRemoveExchange,
  onUpdateExchange,
  height = 400,
  isActive = true,
  onFocus,
}: ExchangesGridProps) {
  const gridRef = useRef<GridRef>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [editingCell, setEditingCell] = useState<{ row: number; col: number; x: number; y: number; width: number } | null>(null)
  const [editValue, setEditValue] = useState<string>('')
  const [activeCell, setActiveCell] = useState<{ rowIndex: number; columnIndex: number } | null>({ rowIndex: 1, columnIndex: 1 })
  const [selections, setSelections] = useState<Array<{ bounds: { top: number; bottom: number; left: number; right: number } }>>([])
  const [selectionStart, setSelectionStart] = useState<{ rowIndex: number; columnIndex: number } | null>(null)
  const [hoveredRemoveCell, setHoveredRemoveCell] = useState<number | null>(null)

  // Column resizing state
  const [columnWidths, setColumnWidths] = useState<number[]>(DEFAULT_COLUMN_WIDTHS)
  const [resizingColumn, setResizingColumn] = useState<number | null>(null)
  const [resizeStartX, setResizeStartX] = useState<number>(0)
  const [resizeStartWidth, setResizeStartWidth] = useState<number>(0)

  // Column headers
  const headers = ['', 'Name', 'Amount', 'Unit', 'Location']

  // Column resize handlers
  const handleResizeStart = useCallback((columnIndex: number, startX: number) => {
    setResizingColumn(columnIndex)
    setResizeStartX(startX)
    setResizeStartWidth(columnWidths[columnIndex])
  }, [columnWidths])

  const handleResizeMove = useCallback((e: MouseEvent) => {
    if (resizingColumn === null) return

    const deltaX = e.clientX - resizeStartX
    const newWidth = Math.max(50, resizeStartWidth + deltaX) // Min width 50px

    setColumnWidths(prev => {
      const updated = [...prev]
      updated[resizingColumn] = newWidth
      return updated
    })
  }, [resizingColumn, resizeStartX, resizeStartWidth])

  const handleResizeEnd = useCallback(() => {
    setResizingColumn(null)
  }, [])

  // Set up global mouse event listeners for column resizing
  useEffect(() => {
    if (resizingColumn === null) return

    document.addEventListener('mousemove', handleResizeMove)
    document.addEventListener('mouseup', handleResizeEnd)
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'

    return () => {
      document.removeEventListener('mousemove', handleResizeMove)
      document.removeEventListener('mouseup', handleResizeEnd)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [resizingColumn, handleResizeMove, handleResizeEnd])

  // Handle cell editing
  const handleCellEdit = useCallback((rowIndex: number, columnIndex: number, currentValue: string, x: number, y: number, width: number) => {
    // Only allow editing Amount (col 2) and Unit (col 3)
    if (columnIndex === 2 || columnIndex === 3) {
      setEditingCell({ row: rowIndex, col: columnIndex, x, y, width })
      setEditValue(currentValue)
    }
  }, [])

  const handleEditComplete = useCallback((save: boolean) => {
    if (editingCell && save && onUpdateExchange) {
      const dataIndex = editingCell.row - 1
      if (editingCell.col === 2) {
        // Amount column
        const numValue = parseFloat(editValue)
        if (!isNaN(numValue)) {
          onUpdateExchange(dataIndex, 'amount', numValue)
        }
      } else if (editingCell.col === 3) {
        // Unit column
        onUpdateExchange(dataIndex, 'unit', editValue)
      }
    }
    setEditingCell(null)
    setEditValue('')
  }, [editingCell, editValue, onUpdateExchange])

  // Keyboard event handler for editing
  useEffect(() => {
    if (!editingCell) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleEditComplete(true)
      } else if (e.key === 'Escape') {
        handleEditComplete(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [editingCell, handleEditComplete])

  // Focus input when editing starts
  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [editingCell])

  // Keyboard navigation handler
  useEffect(() => {
    // Only set up keyboard handler if this grid is active
    if (!isActive) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle if editing
      if (editingCell) return

      // Don't handle if active element is an input
      if (document.activeElement?.tagName === 'INPUT') return

      if (!activeCell) return

      const totalRows = exchanges.length + 1 // +1 for header
      const totalCols = columnWidths.length

      let newActiveCell = { ...activeCell }
      let handled = false

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault()
          newActiveCell.rowIndex = Math.max(1, activeCell.rowIndex - 1) // Start from 1 (skip header)
          handled = true
          break
        case 'ArrowDown':
          e.preventDefault()
          newActiveCell.rowIndex = Math.min(totalRows - 1, activeCell.rowIndex + 1)
          handled = true
          break
        case 'ArrowLeft':
          e.preventDefault()
          newActiveCell.columnIndex = Math.max(0, activeCell.columnIndex - 1)
          handled = true
          break
        case 'ArrowRight':
          e.preventDefault()
          newActiveCell.columnIndex = Math.min(totalCols - 1, activeCell.columnIndex + 1)
          handled = true
          break
        case 'Tab':
          e.preventDefault()
          if (e.shiftKey) {
            // Move left, wrap to previous row
            if (activeCell.columnIndex === 0) {
              newActiveCell.columnIndex = totalCols - 1
              newActiveCell.rowIndex = Math.max(1, activeCell.rowIndex - 1)
            } else {
              newActiveCell.columnIndex = activeCell.columnIndex - 1
            }
          } else {
            // Move right, wrap to next row
            if (activeCell.columnIndex === totalCols - 1) {
              newActiveCell.columnIndex = 0
              newActiveCell.rowIndex = Math.min(totalRows - 1, activeCell.rowIndex + 1)
            } else {
              newActiveCell.columnIndex = activeCell.columnIndex + 1
            }
          }
          handled = true
          break
        case 'Enter':
          e.preventDefault()
          // Start editing if on editable cell (Amount or Unit)
          if (activeCell.columnIndex === 2 || activeCell.columnIndex === 3) {
            const dataIndex = activeCell.rowIndex - 1
            if (dataIndex >= 0 && dataIndex < exchanges.length) {
              const exchange = exchanges[dataIndex]
              const value = activeCell.columnIndex === 2 ? exchange.amount.toString() : exchange.unit
              // Calculate cell position
              let x = 0
              for (let i = 0; i < activeCell.columnIndex; i++) {
                x += columnWidths[i]
              }
              const y = activeCell.rowIndex * ROW_HEIGHT
              handleCellEdit(activeCell.rowIndex, activeCell.columnIndex, value, x, y, columnWidths[activeCell.columnIndex])
            }
          }
          handled = true
          break
        case 'Home':
          e.preventDefault()
          if (e.ctrlKey || e.metaKey) {
            // Ctrl+Home: Go to first cell
            newActiveCell = { rowIndex: 1, columnIndex: 0 }
          } else {
            // Home: Go to first column
            newActiveCell.columnIndex = 0
          }
          handled = true
          break
        case 'End':
          e.preventDefault()
          if (e.ctrlKey || e.metaKey) {
            // Ctrl+End: Go to last cell
            newActiveCell = { rowIndex: totalRows - 1, columnIndex: totalCols - 1 }
          } else {
            // End: Go to last column
            newActiveCell.columnIndex = totalCols - 1
          }
          handled = true
          break
        case 'PageUp':
          e.preventDefault()
          newActiveCell.rowIndex = Math.max(1, activeCell.rowIndex - 10)
          handled = true
          break
        case 'PageDown':
          e.preventDefault()
          newActiveCell.rowIndex = Math.min(totalRows - 1, activeCell.rowIndex + 10)
          handled = true
          break
      }

      if (handled) {
        setActiveCell(newActiveCell)

        // Handle shift selection
        if (e.shiftKey && !['Enter', 'Tab'].includes(e.key)) {
          if (!selectionStart) {
            setSelectionStart(activeCell)
          }
          // Update selection
          const start = selectionStart || activeCell
          setSelections([{
            bounds: {
              top: Math.min(start.rowIndex, newActiveCell.rowIndex),
              bottom: Math.max(start.rowIndex, newActiveCell.rowIndex),
              left: Math.min(start.columnIndex, newActiveCell.columnIndex),
              right: Math.max(start.columnIndex, newActiveCell.columnIndex),
            }
          }])
        } else {
          // Clear selection if not shift-selecting
          setSelections([])
          setSelectionStart(null)
        }

        // Scroll to cell
        if (gridRef.current?.scrollToItem) {
          gridRef.current.scrollToItem(newActiveCell)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeCell, editingCell, exchanges.length, exchanges, handleCellEdit, selectionStart, isActive, columnWidths])

  // Focus container on mount to enable keyboard navigation
  useEffect(() => {
    if (containerRef.current && !editingCell) {
      containerRef.current.focus()
    }
  }, [editingCell])

  // Get badge color based on exchange type
  const getBadgeColor = (exchangeType: string) => {
    switch (exchangeType) {
      case 'production':
        return '#10b981' // green
      case 'technosphere':
        return '#3b82f6' // blue
      case 'biosphere':
        return '#f59e0b' // amber
      default:
        return '#6b7280' // gray
    }
  }

  // Handle cell clicks for active cell
  const handleCellClick = useCallback((rowIndex: number, columnIndex: number) => {
    setActiveCell({ rowIndex, columnIndex })
    setSelections([])
    setSelectionStart(null)

    // Notify parent that this grid is focused
    if (onFocus) {
      onFocus()
    }

    // Focus container to enable keyboard navigation
    if (containerRef.current) {
      containerRef.current.focus()
    }
  }, [onFocus])

  // Cell renderer for the grid
  const itemRenderer = (props: RendererProps) => {
    const { x = 0, y = 0, width = 0, height = 0, rowIndex, columnIndex } = props
    const isHeader = rowIndex === 0

    // Header row
    if (isHeader) {
      return (
        <Group>
          <Rect
            x={x}
            y={y}
            width={width}
            height={height}
            fill="#f9fafb"
            stroke="#e5e7eb"
            strokeWidth={1}
          />
          <Text
            x={x + 12}
            y={y + 12}
            text={headers[columnIndex]}
            fontSize={13}
            fontStyle="bold"
            fill="#374151"
          />
        </Group>
      )
    }

    // Data rows
    const dataIndex = rowIndex - 1
    if (dataIndex >= exchanges.length) return null

    const exchange = exchanges[dataIndex]
    const isEvenRow = rowIndex % 2 === 0

    // Remove button column (col 0)
    if (columnIndex === 0) {
      const isHovered = hoveredRemoveCell === dataIndex

      return (
        <Group
          onClick={() => onRemoveExchange && onRemoveExchange(dataIndex)}
          onTap={() => onRemoveExchange && onRemoveExchange(dataIndex)}
          onMouseEnter={() => setHoveredRemoveCell(dataIndex)}
          onMouseLeave={() => setHoveredRemoveCell(null)}
        >
          <Rect
            x={x}
            y={y}
            width={width}
            height={height}
            fill={isEvenRow ? '#ffffff' : '#f9fafb'}
            stroke="#e5e7eb"
            strokeWidth={0.5}
          />

          {/* Remove button - subtle, only red on hover */}
          {onRemoveExchange && (
            <Text
              x={x}
              y={y + height / 2 - 7}
              width={width}
              text="✕"
              fontSize={14}
              fill={isHovered ? '#dc2626' : '#64748b'}
              align="center"
            />
          )}
        </Group>
      )
    }

    // Name column with badge (col 1)
    if (columnIndex === 1) {
      return (
        <Group
          onClick={() => handleCellClick(rowIndex, columnIndex)}
          onTap={() => handleCellClick(rowIndex, columnIndex)}
        >
          <Rect
            x={x}
            y={y}
            width={width}
            height={height}
            fill={isEvenRow ? '#ffffff' : '#f9fafb'}
            stroke="#e5e7eb"
            strokeWidth={0.5}
          />

          {/* Exchange name */}
          <Text
            x={x + 12}
            y={y + 10}
            width={width - 100}
            text={exchange.name || exchange.input_name}
            fontSize={13}
            fill="#111827"
            ellipsis={true}
            wrap="none"
          />

          {/* Type badge */}
          <Rect
            x={x + width - 85}
            y={y + (height - 20) / 2}
            width={70}
            height={20}
            fill={getBadgeColor((exchange as ExchangeWithType).type || type)}
            cornerRadius={10}
          />
          <Text
            x={x + width - 85}
            y={y + height / 2 - 5}
            width={70}
            text={(exchange as ExchangeWithType).type || type}
            fontSize={10}
            fill="#ffffff"
            align="center"
            fontStyle="bold"
          />
        </Group>
      )
    }

    // Amount column (editable) (col 2)
    if (columnIndex === 2) {
      const isEditing = editingCell?.row === rowIndex && editingCell?.col === columnIndex
      const isEditable = onUpdateExchange !== undefined

      return (
        <Group
          onClick={() => {
            handleCellClick(rowIndex, columnIndex)
            if (isEditable) {
              handleCellEdit(rowIndex, columnIndex, exchange.amount.toString(), x, y, width)
            }
          }}
          onTap={() => {
            handleCellClick(rowIndex, columnIndex)
            if (isEditable) {
              handleCellEdit(rowIndex, columnIndex, exchange.amount.toString(), x, y, width)
            }
          }}
        >
          <Rect
            x={x}
            y={y}
            width={width}
            height={height}
            fill={isEditing ? '#eff6ff' : (isEditable ? '#f0f9ff' : (isEvenRow ? '#ffffff' : '#f9fafb'))}
            stroke={isEditing ? '#3b82f6' : (isEditable ? '#93c5fd' : '#e5e7eb')}
            strokeWidth={isEditing ? 2 : (isEditable ? 1 : 0.5)}
          />
          <Text
            x={x + 12}
            y={y + 18}
            text={isEditing ? editValue : formatExchangeAmount(exchange.amount)}
            fontSize={12}
            fill={isEditing ? '#1e40af' : '#4b5563'}
            fontFamily="monospace"
          />
          {isEditable && !isEditing && (
            <Text
              x={x + width - 18}
              y={y + 18}
              text="✎"
              fontSize={12}
              fill="#9ca3af"
            />
          )}
        </Group>
      )
    }

    // Unit column (editable) (col 3)
    if (columnIndex === 3) {
      const isEditing = editingCell?.row === rowIndex && editingCell?.col === columnIndex
      const isEditable = onUpdateExchange !== undefined

      return (
        <Group
          onClick={() => {
            handleCellClick(rowIndex, columnIndex)
            if (isEditable) {
              handleCellEdit(rowIndex, columnIndex, exchange.unit, x, y, width)
            }
          }}
          onTap={() => {
            handleCellClick(rowIndex, columnIndex)
            if (isEditable) {
              handleCellEdit(rowIndex, columnIndex, exchange.unit, x, y, width)
            }
          }}
        >
          <Rect
            x={x}
            y={y}
            width={width}
            height={height}
            fill={isEditing ? '#eff6ff' : (isEditable ? '#f0f9ff' : (isEvenRow ? '#ffffff' : '#f9fafb'))}
            stroke={isEditing ? '#3b82f6' : (isEditable ? '#93c5fd' : '#e5e7eb')}
            strokeWidth={isEditing ? 2 : (isEditable ? 1 : 0.5)}
          />
          <Text
            x={x + 12}
            y={y + 18}
            text={isEditing ? editValue : exchange.unit}
            fontSize={12}
            fill={isEditing ? '#1e40af' : '#4b5563'}
          />
          {isEditable && !isEditing && (
            <Text
              x={x + width - 18}
              y={y + 18}
              text="✎"
              fontSize={12}
              fill="#9ca3af"
            />
          )}
        </Group>
      )
    }

    // Location column (col 4)
    if (columnIndex === 4) {
      const location = exchange.location || exchange.input_location || '—'
      return (
        <Group
          onClick={() => handleCellClick(rowIndex, columnIndex)}
          onTap={() => handleCellClick(rowIndex, columnIndex)}
        >
          <Rect
            x={x}
            y={y}
            width={width}
            height={height}
            fill={isEvenRow ? '#ffffff' : '#f9fafb'}
            stroke="#e5e7eb"
            strokeWidth={0.5}
          />
          <Text
            x={x + 12}
            y={y + 18}
            text={location}
            fontSize={12}
            fill="#6b7280"
          />
        </Group>
      )
    }

    return null
  }

  const totalRows = exchanges.length + 1 // +1 for header
  const totalHeight = Math.min(height, totalRows * ROW_HEIGHT)

  if (exchanges.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-muted-foreground text-sm border border-border rounded-lg">
        No {type} exchanges
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className={`border rounded-lg overflow-hidden relative focus:outline-none ${
        isActive ? 'border-primary ring-2 ring-primary' : 'border-border'
      }`}
      data-testid={`exchanges-grid-${type}`}
      tabIndex={0}
      onClick={() => onFocus && onFocus()}
    >
      <Grid
        ref={gridRef}
        width={columnWidths.reduce((sum, w) => sum + w, 0)}
        height={totalHeight}
        rowCount={totalRows}
        columnCount={columnWidths.length}
        rowHeight={(index) => (index === 0 ? HEADER_HEIGHT : ROW_HEIGHT)}
        columnWidth={(index) => columnWidths[index]}
        itemRenderer={itemRenderer}
        activeCell={activeCell}
        selections={selections}
        frozenRows={1}
        showGridLines={true}
        gridLineColor="#e5e7eb"
        gridLineWidth={1}
        selectionBackgroundColor="rgba(59, 130, 246, 0.1)"
        selectionBorderColor="rgba(59, 130, 246, 1)"
        selectionStrokeWidth={2}
        activeCellStrokeWidth={2}
        showFillHandle={onUpdateExchange !== undefined}
        fillhandleBorderColor="rgba(59, 130, 246, 1)"
        showScrollbar={true}
        scrollbarSize={13}
        snap={false}
        overscanCount={2}
      />
      {/* Column resize handles */}
      {columnWidths.map((_, colIndex) => {
        if (colIndex === columnWidths.length - 1) return null // No resize handle for last column

        let xPos = 0
        for (let i = 0; i <= colIndex; i++) {
          xPos += columnWidths[i]
        }

        return (
          <div
            key={`resize-${colIndex}`}
            className="absolute top-0 w-1 hover:w-2 cursor-col-resize bg-transparent hover:bg-primary/30 transition-all z-10"
            style={{
              left: `${xPos - 4}px`,
              width: '8px',
              height: `${HEADER_HEIGHT}px`,
            }}
            onMouseDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
              handleResizeStart(colIndex, e.clientX)
            }}
          />
        )
      })}
      {/* Input overlay for editing */}
      {editingCell && (
        <input
          ref={inputRef}
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={() => handleEditComplete(true)}
          onPointerDown={(e) => e.stopPropagation()}
          onFocus={(e) => e.stopPropagation()}
          className="absolute border-2 border-blue-500 bg-blue-50 px-3 py-1 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-text"
          style={{
            left: `${editingCell.x}px`,
            top: `${editingCell.y}px`,
            width: `${editingCell.width}px`,
            height: `${ROW_HEIGHT}px`,
          }}
        />
      )}
    </div>
  )
}
