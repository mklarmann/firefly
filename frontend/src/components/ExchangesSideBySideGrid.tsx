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
  // Add type information to each exchange
  const inputMaterials = useMemo(() => {
    const techWithType = exchanges.technosphere.map(ex => ({...ex, type: 'technosphere' as const}))
    const bioWithType = exchanges.biosphere.map(ex => ({...ex, type: 'biosphere' as const}))
    return [...techWithType, ...bioWithType]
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
    <div className="flex flex-col gap-4">
      {/* Output Materials (Top) */}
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
              {isEditable && onOutputSearchOpenChange && (
                <Popover open={showOutputSearch} onOpenChange={onOutputSearchOpenChange}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7"
                      onClick={(e) => {
                        e.stopPropagation()
                      }}
                    >
                      <Plus className="mr-1 h-4 w-4" />
                      Add Output Flow
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px]" align="start" onClick={(e) => e.stopPropagation()}>
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold">Add Output Flow</h3>

                      <Input
                        type="text"
                        placeholder="Search materials..."
                        value={outputSearchQuery}
                        onChange={(e) => onOutputSearchChange?.(e.target.value)}
                        className="h-9"
                        autoFocus
                      />

                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className={`flex-1 gap-1 ${!showBiosphereOnly ? 'bg-primary/5' : ''}`}
                          onClick={() => onBiosphereToggle?.(false)}
                        >
                          <Package className="h-4 w-4" />
                          Products
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className={`flex-1 gap-1 ${showBiosphereOnly ? 'bg-primary/5' : ''}`}
                          onClick={() => onBiosphereToggle?.(true)}
                        >
                          <TreePine className="h-4 w-4" />
                          Elementary Flows
                        </Button>
                      </div>

                      <ScrollArea className="h-[300px]">
                        <div className="space-y-2">
                          {outputSearchResults.map((material) => (
                            <div
                              key={`${material.database}-${material.code}`}
                              className="flex items-center justify-between rounded-lg border p-3 hover:bg-slate-50 cursor-pointer transition-colors"
                              onClick={(e) => {
                                e.stopPropagation()
                                onAddMaterial?.(material, 'output')
                              }}
                            >
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm truncate">{material.name}</p>
                                <div className="flex items-center gap-2 text-xs text-slate-500">
                                  <span>{material.database}</span>
                                  <span>•</span>
                                  <span>{material.location || 'Global'}</span>
                                </div>
                                {material.categories && material.categories.length > 0 && (
                                  <div className="text-xs text-emerald-600 italic mt-1">
                                    {material.categories.join(' / ')}
                                  </div>
                                )}
                              </div>
                              <Button size="sm" className="ml-3 h-8">
                                Add
                              </Button>
                            </div>
                          ))}
                          {outputSearchQuery.length >= 2 && outputSearchResults.length === 0 && !isSearching && (
                            <div className="p-4 text-center text-sm text-slate-500">
                              No existing materials found
                            </div>
                          )}
                          {outputSearchQuery.length < 2 && (
                            <div className="p-4 text-center text-sm text-slate-500">
                              Type at least 2 characters to search
                            </div>
                          )}
                          {isSearching && (
                            <div className="p-4 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Searching...
                            </div>
                          )}
                        </div>
                      </ScrollArea>
                    </div>
                  </PopoverContent>
                </Popover>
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

      {/* Input Materials (Bottom) */}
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
              {isEditable && onInputSearchOpenChange && (
                <Popover open={showInputSearch} onOpenChange={onInputSearchOpenChange}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7"
                      onClick={(e) => {
                        e.stopPropagation()
                      }}
                    >
                      <Plus className="mr-1 h-4 w-4" />
                      Add Input Flow
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px]" align="start" onClick={(e) => e.stopPropagation()}>
                    <div className="space-y-3">
                      <h3 className="text-sm font-semibold">Add Input Flow</h3>

                      <Input
                        type="text"
                        placeholder="Search materials..."
                        value={inputSearchQuery}
                        onChange={(e) => onInputSearchChange?.(e.target.value)}
                        className="h-9"
                        autoFocus
                      />

                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className={`flex-1 gap-1 ${!showBiosphereOnly ? 'bg-primary/5' : ''}`}
                          onClick={() => onBiosphereToggle?.(false)}
                        >
                          <Package className="h-4 w-4" />
                          Products
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className={`flex-1 gap-1 ${showBiosphereOnly ? 'bg-primary/5' : ''}`}
                          onClick={() => onBiosphereToggle?.(true)}
                        >
                          <TreePine className="h-4 w-4" />
                          Elementary Flows
                        </Button>
                      </div>

                      <ScrollArea className="h-[300px]">
                        <div className="space-y-2">
                          {inputSearchResults.map((material) => (
                            <div
                              key={`${material.database}-${material.code}`}
                              className="flex items-center justify-between rounded-lg border p-3 hover:bg-slate-50 cursor-pointer transition-colors"
                              onClick={(e) => {
                                e.stopPropagation()
                                onAddMaterial?.(material, 'input')
                              }}
                            >
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm truncate">{material.name}</p>
                                <div className="flex items-center gap-2 text-xs text-slate-500">
                                  <span>{material.database}</span>
                                  <span>•</span>
                                  <span>{material.location || 'Global'}</span>
                                </div>
                                {material.categories && material.categories.length > 0 && (
                                  <div className="text-xs text-emerald-600 italic mt-1">
                                    {material.categories.join(' / ')}
                                  </div>
                                )}
                              </div>
                              <Button size="sm" className="ml-3 h-8">
                                Add
                              </Button>
                            </div>
                          ))}
                          {inputSearchQuery.length >= 2 && inputSearchResults.length === 0 && !isSearching && (
                            <div className="p-4 text-center text-sm text-slate-500">
                              No existing materials found
                            </div>
                          )}
                          {inputSearchQuery.length < 2 && (
                            <div className="p-4 text-center text-sm text-slate-500">
                              Type at least 2 characters to search
                            </div>
                          )}
                          {isSearching && (
                            <div className="p-4 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Searching...
                            </div>
                          )}
                        </div>
                      </ScrollArea>
                    </div>
                  </PopoverContent>
                </Popover>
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
    </div>
  )
}
