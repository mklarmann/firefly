/**
 * ExchangesTable Component
 *
 * Simple table-based alternative to canvas grid for displaying input/output flows
 * Compatible with React 19
 */

import type { Exchange } from '@/types/api'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'

interface ExchangesTableProps {
  exchanges: Exchange[]
  type: 'production' | 'technosphere' | 'biosphere'
  onRemoveExchange?: (index: number) => void
  height?: number
}

export function ExchangesTable({
  exchanges,
  type,
  onRemoveExchange,
  height = 400,
}: ExchangesTableProps) {
  // Get badge variant based on exchange type
  const getBadgeVariant = (exchangeType: string) => {
    switch (exchangeType) {
      case 'production':
        return 'default' // green
      case 'technosphere':
        return 'secondary' // blue
      case 'biosphere':
        return 'outline' // amber
      default:
        return 'secondary'
    }
  }

  if (exchanges.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-muted-foreground text-sm border border-border rounded-lg">
        No {type} exchanges
      </div>
    )
  }

  return (
    <div
      className="border border-border rounded-lg overflow-hidden"
      data-testid={`exchanges-grid-${type}`}
      style={{ maxHeight: height, overflowY: 'auto' }}
    >
      <Table>
        <TableHeader className="sticky top-0 bg-muted z-10">
          <TableRow>
            <TableHead className="w-[350px]">Name</TableHead>
            <TableHead className="w-[120px] text-right font-mono">Amount</TableHead>
            <TableHead className="w-[100px]">Unit</TableHead>
            <TableHead className="w-[150px]">Location</TableHead>
            {onRemoveExchange && <TableHead className="w-[80px]"></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {exchanges.map((exchange, index) => {
            const location = exchange.location || exchange.input_location || '—'

            return (
              <TableRow key={index}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <span className="truncate max-w-[250px]" title={exchange.name || exchange.input_name}>
                      {exchange.name || exchange.input_name}
                    </span>
                    <Badge variant={getBadgeVariant(type)} className="shrink-0 text-[10px] px-2 py-0.5">
                      {type}
                    </Badge>
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono text-xs text-muted-foreground">
                  {exchange.amount.toExponential(3)}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {exchange.unit}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {location}
                </TableCell>
                {onRemoveExchange && (
                  <TableCell>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => onRemoveExchange(index)}
                      className="h-6 w-6 p-0"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
