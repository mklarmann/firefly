/**
 * ExchangesGrid Component
 *
 * High-performance canvas-based grid for displaying input/output flows
 * Uses @rowsncolumns/grid with React Konva for custom cell rendering
 */

import { useRef } from 'react'
import { Grid } from '@rowsncolumns/grid'
import { Group, Rect, Text } from 'react-konva'
import type { Exchange } from '@/types/api'
import type { RendererProps } from '@rowsncolumns/grid/dist/Grid'

interface ExchangesGridProps {
  exchanges: Exchange[]
  type: 'production' | 'technosphere' | 'biosphere'
  onRemoveExchange?: (index: number) => void
  height?: number
}

const HEADER_HEIGHT = 40
const ROW_HEIGHT = 50
const COLUMN_WIDTHS = [350, 120, 100, 150, 80] // name, amount, unit, location, remove

export function ExchangesGrid({
  exchanges,
  type,
  onRemoveExchange,
  height = 400,
}: ExchangesGridProps) {
  const gridRef = useRef(null)

  // Column headers
  const headers = ['Name', 'Amount', 'Unit', 'Location', '']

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

    // Name column with badge
    if (columnIndex === 0) {
      return (
        <Group>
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
            y={y + 15}
            width={70}
            height={20}
            fill={getBadgeColor(type)}
            cornerRadius={10}
          />
          <Text
            x={x + width - 83}
            y={y + 17}
            width={66}
            text={type}
            fontSize={10}
            fill="#ffffff"
            align="center"
            fontStyle="bold"
          />
        </Group>
      )
    }

    // Amount column
    if (columnIndex === 1) {
      return (
        <Group>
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
            text={exchange.amount.toExponential(3)}
            fontSize={12}
            fill="#4b5563"
            fontFamily="monospace"
          />
        </Group>
      )
    }

    // Unit column
    if (columnIndex === 2) {
      return (
        <Group>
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
            text={exchange.unit}
            fontSize={12}
            fill="#4b5563"
          />
        </Group>
      )
    }

    // Location column
    if (columnIndex === 3) {
      const location = exchange.location || exchange.input_location || '—'
      return (
        <Group>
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

    // Remove button column
    if (columnIndex === 4 && onRemoveExchange) {
      return (
        <Group
          onClick={() => onRemoveExchange(dataIndex)}
          onTap={() => onRemoveExchange(dataIndex)}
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

          {/* Remove button */}
          <Rect
            x={x + 20}
            y={y + 15}
            width={40}
            height={20}
            fill="#ef4444"
            cornerRadius={4}
          />
          <Text
            x={x + 25}
            y={y + 17}
            text="✕"
            fontSize={14}
            fill="#ffffff"
            fontStyle="bold"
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
    <div className="border border-border rounded-lg overflow-hidden" data-testid={`exchanges-grid-${type}`}>
      <Grid
        ref={gridRef}
        width={900}
        height={totalHeight}
        rowCount={totalRows}
        columnCount={COLUMN_WIDTHS.length}
        rowHeight={(index) => (index === 0 ? HEADER_HEIGHT : ROW_HEIGHT)}
        columnWidth={(index) => COLUMN_WIDTHS[index]}
        itemRenderer={itemRenderer}
      />
    </div>
  )
}
