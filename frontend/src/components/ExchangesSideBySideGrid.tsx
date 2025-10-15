/**
 * ExchangesSideBySideGrid Component
 *
 * Two-column layout with canvas grids for inputs and outputs
 * Matches eaternity-dashboard materials-section.tsx design pattern
 */

import { useMemo, useState } from 'react'
import { ExchangesGrid } from './ExchangesGrid'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Package, TreePine, ChevronRight, Plus, Loader2 } from 'lucide-react'
import type { ExchangesByType, Exchange, Activity } from '@/types/api'

interface ExchangesSideBySideGridProps {
  exchanges: ExchangesByType
  onRemoveExchange?: (type: 'input' | 'output', index: number) => void
  onUpdateExchange?: (type: 'input' | 'output', index: number, field: 'amount' | 'unit', value: string | number) => void
  onAddInputClick?: () => void
  onAddOutputClick?: () => void
  isEditable?: boolean
  // Search state and handlers - passed from parent
  showInputSearch?: boolean
  showOutputSearch?: boolean
  inputSearchQuery?: string
  outputSearchQuery?: string
  showBiosphereOnly?: boolean
  inputSearchResults?: Activity[]
  outputSearchResults?: Activity[]
  isSearching?: boolean
  onInputSearchChange?: (query: string) => void
  onOutputSearchChange?: (query: string) => void
  onBiosphereToggle?: (showBiosphere: boolean) => void
  onAddMaterial?: (material: Activity, type: 'input' | 'output') => void
  onInputSearchOpenChange?: (open: boolean) => void
  onOutputSearchOpenChange?: (open: boolean) => void
}

export function ExchangesSideBySideGrid({
  exchanges,
  onRemoveExchange,
  onUpdateExchange,
  onAddInputClick,
  onAddOutputClick,
  isEditable = false,
  showInputSearch = false,
  showOutputSearch = false,
  inputSearchQuery = '',
  outputSearchQuery = '',
  showBiosphereOnly = false,
  inputSearchResults = [],
  outputSearchResults = [],
  isSearching = false,
  onInputSearchChange,
  onOutputSearchChange,
  onBiosphereToggle,
  onAddMaterial,
  onInputSearchOpenChange,
  onOutputSearchOpenChange,
}: ExchangesSideBySideGridProps) {
  const [inputCollapsed, setInputCollapsed] = useState(false)
  const [outputCollapsed, setOutputCollapsed] = useState(false)
  const [activeGrid, setActiveGrid] = useState<'input' | 'output' | null>('input')

  // Combine technosphere and biosphere into input materials
  const inputMaterials = useMemo(() => {
    return [...exchanges.technosphere, ...exchanges.biosphere]
  }, [exchanges.technosphere, exchanges.biosphere])

  // Production flows are output materials
  const outputMaterials = useMemo(() => {
    return exchanges.production
  }, [exchanges.production])

  const handleInputRemove = (index: number) => {
    if (onRemoveExchange) {
      onRemoveExchange('input', index)
    }
  }

  const handleOutputRemove = (index: number) => {
    if (onRemoveExchange) {
      onRemoveExchange('output', index)
    }
  }

  const handleInputUpdate = (index: number, field: 'amount' | 'unit', value: string | number) => {
    if (onUpdateExchange) {
      onUpdateExchange('input', index, field, value)
    }
  }

  const handleOutputUpdate = (index: number, field: 'amount' | 'unit', value: string | number) => {
    if (onUpdateExchange) {
      onUpdateExchange('output', index, field, value)
    }
  }

  return (
    <div className="grid grid-cols-2 items-start gap-4">
      {/* Input Materials (Left) */}
      <Card className="relative border border-slate-200 bg-background">
        <CardHeader
          className="cursor-pointer select-none py-5"
          onClick={() => setInputCollapsed(!inputCollapsed)}
        >
          <CardTitle className="flex items-center justify-between text-base">
            <div className="flex items-center gap-2">
              <ChevronRight
                className={`h-4 w-4 transition-transform ${
                  !inputCollapsed ? 'rotate-90' : ''
                }`}
              />
              <span>Input Materials ({inputMaterials.length})</span>
              <div className="flex items-center gap-1">
                <Package className="h-4 w-4 text-blue-600" />
                <TreePine className="h-4 w-4 text-emerald-500" />
              </div>
            </div>
            <div className="relative flex items-center gap-3">
              {isEditable && onAddInputClick && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7"
                  onClick={(e) => {
                    e.stopPropagation()
                    onAddInputClick()
                  }}
                >
                  <Plus className="mr-1 h-4 w-4" />
                  Add Input Flow
                </Button>
              )}
            </div>
          </CardTitle>
        </CardHeader>
        {!inputCollapsed && (
          <CardContent>
            <ExchangesGrid
              exchanges={inputMaterials as Exchange[]}
              type="technosphere"
              onRemoveExchange={onRemoveExchange ? handleInputRemove : undefined}
              onUpdateExchange={onUpdateExchange ? handleInputUpdate : undefined}
              isActive={activeGrid === 'input'}
              onFocus={() => setActiveGrid('input')}
            />
          </CardContent>
        )}
      </Card>

      {/* Output Materials (Right) */}
      <Card className="relative border border-slate-200 bg-background">
        <CardHeader
          className="cursor-pointer select-none py-5"
          onClick={() => setOutputCollapsed(!outputCollapsed)}
        >
          <CardTitle className="flex items-center justify-between text-base">
            <div className="flex items-center gap-2">
              <ChevronRight
                className={`h-4 w-4 transition-transform ${
                  !outputCollapsed ? 'rotate-90' : ''
                }`}
              />
              <span>Output Materials ({outputMaterials.length})</span>
              <div className="flex items-center gap-1">
                <Package className="h-4 w-4 text-green-600" />
              </div>
            </div>
            <div className="relative flex items-center gap-3">
              {isEditable && onAddOutputClick && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7"
                  onClick={(e) => {
                    e.stopPropagation()
                    onAddOutputClick()
                  }}
                >
                  <Plus className="mr-1 h-4 w-4" />
                  Add Output Flow
                </Button>
              )}
            </div>
          </CardTitle>
        </CardHeader>
        {!outputCollapsed && (
          <CardContent>
            <ExchangesGrid
              exchanges={outputMaterials as Exchange[]}
              type="production"
              onRemoveExchange={onRemoveExchange ? handleOutputRemove : undefined}
              onUpdateExchange={onUpdateExchange ? handleOutputUpdate : undefined}
              isActive={activeGrid === 'output'}
              onFocus={() => setActiveGrid('output')}
            />
          </CardContent>
        )}
      </Card>
    </div>
  )
}
