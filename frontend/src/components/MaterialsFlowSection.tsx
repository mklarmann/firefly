/**
 * Materials Flow Section Component
 *
 * Features:
 * - Two-column grid layout for Input/Output
 * - Color-coded badges for exchange types
 * - Collapsible tables with dashed borders
 * - Icons based on exchange type
 * - Separates production, technosphere, and biosphere flows
 * - Edit mode with add/delete exchange functionality
 */

import { useState, useEffect } from 'react'
import { ChevronRight, Package, ArrowRightLeft, Network, Droplets, Leaf, Plus, Trash2, Edit, X, Loader2, Search } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { ExchangesByType, ExchangeCreate, Activity } from '@/types/api'
import { api } from '@/services/api'
import { AddExchangeDrawer } from './AddExchangeDrawer'

// Extended Exchange type with all fields that may come from backend
interface ExchangeDisplay {
  amount: number
  unit: string
  name?: string
  input_name?: string
  input_key?: [string, string] | null
  location?: string
  input_location?: string
  input_database?: string
  input_code?: string
  categories?: string[]
}

interface MaterialsFlowSectionProps {
  exchanges: ExchangesByType
  isCollapsed: boolean
  onToggle: () => void
  activityDatabase: string
  activityCode: string
  onAddExchange?: (exchange: ExchangeCreate) => Promise<void>
  onDeleteExchange?: (inputDatabase: string, inputCode: string) => Promise<void>
  onUpdateExchange?: (inputDatabase: string, inputCode: string, amount: number) => Promise<void>
  isEditable?: boolean
}

export function MaterialsFlowSection({
  exchanges,
  isCollapsed,
  onToggle,
  activityDatabase,
  activityCode,
  onAddExchange,
  onDeleteExchange,
  onUpdateExchange,
  isEditable = false
}: MaterialsFlowSectionProps) {
  const [inputCollapsed, setInputCollapsed] = useState(false)
  const [outputCollapsed, setOutputCollapsed] = useState(false)
  const [isEditMode, setIsEditMode] = useState(false)
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false)
  const [isInputPopoverOpen, setIsInputPopoverOpen] = useState(false)
  const [isOutputPopoverOpen, setIsOutputPopoverOpen] = useState(false)
  const [deletingExchange, setDeletingExchange] = useState<string | null>(null)
  const [editingAmounts, setEditingAmounts] = useState<Record<string, string>>({})

  // Search state for popovers
  const [inputSearchTerm, setInputSearchTerm] = useState('')
  const [outputSearchTerm, setOutputSearchTerm] = useState('')
  const [inputSearchResults, setInputSearchResults] = useState<Activity[]>([])
  const [outputSearchResults, setOutputSearchResults] = useState<Activity[]>([])
  const [isInputSearching, setIsInputSearching] = useState(false)
  const [isOutputSearching, setIsOutputSearching] = useState(false)
  const [inputExchangeType, setInputExchangeType] = useState<'technosphere' | 'biosphere'>('technosphere')
  const [outputExchangeType, setOutputExchangeType] = useState<'production'>('production')

  // Debounced search for input popover
  useEffect(() => {
    if (inputSearchTerm.length < 2) {
      setInputSearchResults([])
      return
    }

    const timer = setTimeout(async () => {
      setIsInputSearching(true)
      try {
        const results = await api.searchActivities(inputSearchTerm, 50)
        setInputSearchResults(results)
      } catch (error) {
        console.error('Input search failed:', error)
        setInputSearchResults([])
      } finally {
        setIsInputSearching(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [inputSearchTerm])

  // Debounced search for output popover
  useEffect(() => {
    if (outputSearchTerm.length < 2) {
      setOutputSearchResults([])
      return
    }

    const timer = setTimeout(async () => {
      setIsOutputSearching(true)
      try {
        const results = await api.searchActivities(outputSearchTerm, 50)
        setOutputSearchResults(results)
      } catch (error) {
        console.error('Output search failed:', error)
        setOutputSearchResults([])
      } finally {
        setIsOutputSearching(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [outputSearchTerm])

  // Helper function to get exchange name
  const getExchangeName = (ex: ExchangeDisplay): string => {
    return ex.name || ex.input_name || 'Unknown'
  }

  // Helper function to get exchange location
  const getExchangeLocation = (ex: ExchangeDisplay): string | undefined => {
    return ex.location || ex.input_location
  }

  // Get exchange ID for tracking delete state
  const getExchangeId = (ex: ExchangeDisplay): string => {
    const inputDb = ex.input_database || (ex.input_key ? ex.input_key[0] : '')
    const inputCode = ex.input_code || (ex.input_key ? ex.input_key[1] : '')
    return `${inputDb}:${inputCode}`
  }

  // Handler for deleting exchange
  const handleDeleteExchange = async (ex: ExchangeDisplay) => {
    if (!onDeleteExchange) return

    const inputDb = ex.input_database || (ex.input_key ? ex.input_key[0] : '')
    const inputCode = ex.input_code || (ex.input_key ? ex.input_key[1] : '')

    if (!inputDb || !inputCode) {
      console.error('Cannot delete exchange: missing input_key information')
      return
    }

    if (!confirm(`Delete exchange "${getExchangeName(ex)}"?`)) {
      return
    }

    const exchangeId = `${inputDb}:${inputCode}`
    setDeletingExchange(exchangeId)

    try {
      await onDeleteExchange(inputDb, inputCode)
    } catch (error) {
      console.error('Failed to delete exchange:', error)
      alert('Failed to delete exchange. See console for details.')
    } finally {
      setDeletingExchange(null)
    }
  }

  // Handler for adding exchange
  const handleAddExchange = async (exchange: ExchangeCreate) => {
    if (!onAddExchange) return
    await onAddExchange(exchange)
  }

  // Handler for adding from input popover
  const handleAddFromInputPopover = async (activity: Activity) => {
    if (!onAddExchange) return

    try {
      const exchange: ExchangeCreate = {
        input_database: activity.database,
        input_code: activity.code,
        amount: 1.0,
        type: inputExchangeType,
        unit: activity.unit
      }

      await onAddExchange(exchange)

      // Reset and close
      setInputSearchTerm('')
      setInputSearchResults([])
      setIsInputPopoverOpen(false)
    } catch (error) {
      console.error('Failed to add exchange:', error)
      alert('Failed to add exchange. See console for details.')
    }
  }

  // Handler for adding from output popover
  const handleAddFromOutputPopover = async (activity: Activity) => {
    if (!onAddExchange) return

    try {
      const exchange: ExchangeCreate = {
        input_database: activity.database,
        input_code: activity.code,
        amount: 1.0,
        type: outputExchangeType,
        unit: activity.unit
      }

      await onAddExchange(exchange)

      // Reset and close
      setOutputSearchTerm('')
      setOutputSearchResults([])
      setIsOutputPopoverOpen(false)
    } catch (error) {
      console.error('Failed to add exchange:', error)
      alert('Failed to add exchange. See console for details.')
    }
  }

  // Handler for updating exchange amount
  const handleUpdateAmount = async (ex: ExchangeDisplay) => {
    if (!onUpdateExchange) return

    const exchangeId = getExchangeId(ex)
    const newAmount = editingAmounts[exchangeId]

    if (!newAmount || newAmount === ex.amount.toString()) {
      // No change, just clear editing state
      setEditingAmounts(prev => {
        const updated = { ...prev }
        delete updated[exchangeId]
        return updated
      })
      return
    }

    const inputDb = ex.input_database || (ex.input_key ? ex.input_key[0] : '')
    const inputCode = ex.input_code || (ex.input_key ? ex.input_key[1] : '')

    if (!inputDb || !inputCode) {
      console.error('Cannot update exchange: missing input_key information')
      return
    }

    try {
      await onUpdateExchange(inputDb, inputCode, parseFloat(newAmount))
      // Clear editing state on success
      setEditingAmounts(prev => {
        const updated = { ...prev }
        delete updated[exchangeId]
        return updated
      })
    } catch (error) {
      console.error('Failed to update exchange amount:', error)
      alert('Failed to update amount. See console for details.')
    }
  }

  // Render exchange row with optional delete button
  const renderExchangeRow = (ex: ExchangeDisplay, idx: number) => {
    const exchangeId = getExchangeId(ex)
    const isDeleting = deletingExchange === exchangeId
    const isEditing = exchangeId in editingAmounts

    return (
      <tr key={idx} className="hover:bg-muted/30">
        <td className="py-2 pr-2">
          <div className="font-medium">{getExchangeName(ex)}</div>
          {getExchangeLocation(ex) && (
            <div className="text-xs text-muted-foreground">
              {getExchangeLocation(ex)}
            </div>
          )}
          {ex.categories && (
            <div className="text-xs text-muted-foreground">
              {ex.categories.join(' / ')}
            </div>
          )}
        </td>
        <td className="py-2 text-right whitespace-nowrap font-mono">
          {isEditMode && isEditable ? (
            <div className="flex items-center justify-end gap-1">
              <Input
                type="number"
                step="0.001"
                value={isEditing ? editingAmounts[exchangeId] : ex.amount}
                onChange={(e) => setEditingAmounts(prev => ({ ...prev, [exchangeId]: e.target.value }))}
                onBlur={() => handleUpdateAmount(ex)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleUpdateAmount(ex)
                  } else if (e.key === 'Escape') {
                    setEditingAmounts(prev => {
                      const updated = { ...prev }
                      delete updated[exchangeId]
                      return updated
                    })
                  }
                }}
                className="w-28 h-7 text-right font-mono text-sm"
                data-testid={`amount-input-${idx}`}
              />
              <span className="text-xs text-muted-foreground min-w-[40px]">{ex.unit}</span>
            </div>
          ) : (
            <>
              <div className="font-medium">{ex.amount.toExponential(2)}</div>
              <div className="text-xs text-muted-foreground">{ex.unit}</div>
            </>
          )}
        </td>
        {isEditMode && isEditable && (
          <td className="py-2 pl-2 w-10">
            <Button
              variant="ghost"
              size="sm"
              data-testid={`delete-exchange-${idx}`}
              onClick={(e) => {
                e.stopPropagation()
                handleDeleteExchange(ex)
              }}
              disabled={isDeleting}
              className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              {isDeleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </Button>
          </td>
        )}
      </tr>
    )
  }

  // Separate inputs and outputs
  const inputs = [...exchanges.technosphere, ...exchanges.biosphere]
  const outputs = exchanges.production

  const totalInputs = inputs.length
  const totalOutputs = outputs.length

  return (
    <>
      <Card>
        <CardHeader
          className="cursor-pointer"
          onClick={(e) => {
            // Don't toggle if clicking on edit button
            if ((e.target as HTMLElement).closest('button')) return
            onToggle()
          }}
        >
          <CardTitle className="flex items-center gap-2 justify-between">
            <div className="flex items-center gap-2">
              <ChevronRight className={`h-5 w-5 transition-transform ${!isCollapsed ? 'rotate-90' : ''}`} />
              <ArrowRightLeft className="h-5 w-5 text-primary" />
              <span>Materials Flow</span>
            </div>

            {isEditable && !isCollapsed && (
              <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                {isEditMode ? (
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="exit-edit-mode-button"
                    onClick={() => setIsEditMode(false)}
                    className="h-8"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Done
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="enter-edit-mode-button"
                    onClick={() => setIsEditMode(true)}
                    className="h-8"
                  >
                    <Edit className="h-4 w-4 mr-1" />
                    Edit
                  </Button>
                )}
              </div>
            )}
          </CardTitle>
        </CardHeader>

        {!isCollapsed && (
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              {/* Input Materials Card */}
              <Card>
                <CardHeader
                  className="cursor-pointer bg-muted/20"
                  onClick={(e) => {
                    // Don't toggle if clicking on button
                    if ((e.target as HTMLElement).closest('button')) return
                    setInputCollapsed(!inputCollapsed)
                  }}
                >
                  <CardTitle className="flex items-center gap-2 text-base justify-between">
                    <div className="flex items-center gap-2">
                      <ChevronRight className={`h-4 w-4 transition-transform ${!inputCollapsed ? 'rotate-90' : ''}`} />
                      <Package className="h-5 w-5 text-blue-600" />
                      <span>Inputs ({totalInputs})</span>
                    </div>

                    {isEditMode && isEditable && (
                      <Popover open={isInputPopoverOpen} onOpenChange={setIsInputPopoverOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            data-testid="add-input-flow-button"
                            onClick={(e) => e.stopPropagation()}
                            className="h-7"
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Add Flow
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[340px]" align="end" onClick={(e) => e.stopPropagation()}>
                          <div className="space-y-2">
                            {/* Search Input */}
                            <div className="relative">
                              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                placeholder="Search activities..."
                                value={inputSearchTerm}
                                onChange={(e) => setInputSearchTerm(e.target.value)}
                                className="pl-8"
                              />
                              {isInputSearching && (
                                <Loader2 className="absolute right-2 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
                              )}
                            </div>

                            {/* Exchange Type Selector */}
                            <Select value={inputExchangeType} onValueChange={(value: typeof inputExchangeType) => setInputExchangeType(value)}>
                              <SelectTrigger className="h-9">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="technosphere">Technosphere</SelectItem>
                                <SelectItem value="biosphere">Biosphere</SelectItem>
                              </SelectContent>
                            </Select>

                            {/* Search Results */}
                            <ScrollArea className="h-[200px]">
                              <div className="space-y-1">
                                {inputSearchResults.map((activity) => (
                                  <div
                                    key={`${activity.database}-${activity.code}`}
                                    className="flex items-center justify-between rounded-lg border p-2 hover:bg-muted/50 cursor-pointer"
                                    onClick={() => handleAddFromInputPopover(activity)}
                                  >
                                    <div className="flex-1 min-w-0">
                                      <p className="font-medium text-sm truncate">{activity.name}</p>
                                      <p className="text-xs text-muted-foreground">
                                        {activity.database} • {activity.location || 'Global'}
                                      </p>
                                    </div>
                                    <Button size="sm" className="ml-2 h-7">
                                      Add
                                    </Button>
                                  </div>
                                ))}
                                {inputSearchTerm.length >= 2 && inputSearchResults.length === 0 && !isInputSearching && (
                                  <p className="text-sm text-center text-muted-foreground py-4">
                                    No activities found
                                  </p>
                                )}
                                {inputSearchTerm.length < 2 && (
                                  <p className="text-sm text-center text-muted-foreground py-4">
                                    Type at least 2 characters to search
                                  </p>
                                )}
                              </div>
                            </ScrollArea>
                          </div>
                        </PopoverContent>
                      </Popover>
                    )}
                  </CardTitle>
                </CardHeader>

                {!inputCollapsed && totalInputs > 0 && (
                  <CardContent className="pt-4">
                    <div className="space-y-4">
                      {/* Technosphere Inputs */}
                      {exchanges.technosphere.length > 0 && (
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <Network className="h-4 w-4 text-blue-600" />
                            <span className="text-sm font-medium">Technosphere</span>
                            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-300">
                              {exchanges.technosphere.length}
                            </Badge>
                          </div>
                          <table className="w-full text-sm [&_tr]:border-b [&_tr]:border-dashed [&_tr:last-child]:border-0">
                            <tbody>
                              {exchanges.technosphere.map((ex, idx) =>
                                renderExchangeRow(ex as ExchangeDisplay, idx)
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* Biosphere Inputs (with separator if technosphere exists) */}
                      {exchanges.biosphere.length > 0 && (
                        <div className={exchanges.technosphere.length > 0 ? 'border-t pt-4' : ''}>
                          <div className="flex items-center gap-2 mb-2">
                            <Droplets className="h-4 w-4 text-amber-600" />
                            <span className="text-sm font-medium">Biosphere</span>
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                              {exchanges.biosphere.length}
                            </Badge>
                          </div>
                          <table className="w-full text-sm [&_tr]:border-b [&_tr]:border-dashed [&_tr:last-child]:border-0">
                            <tbody>
                              {exchanges.biosphere.map((ex, idx) =>
                                renderExchangeRow(ex as ExchangeDisplay, idx + exchanges.technosphere.length)
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </CardContent>
                )}

                {!inputCollapsed && totalInputs === 0 && (
                  <CardContent className="pt-4">
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No input flows
                    </p>
                  </CardContent>
                )}
              </Card>

              {/* Output Materials Card */}
              <Card>
                <CardHeader
                  className="cursor-pointer bg-muted/20"
                  onClick={(e) => {
                    // Don't toggle if clicking on button
                    if ((e.target as HTMLElement).closest('button')) return
                    setOutputCollapsed(!outputCollapsed)
                  }}
                >
                  <CardTitle className="flex items-center gap-2 text-base justify-between">
                    <div className="flex items-center gap-2">
                      <ChevronRight className={`h-4 w-4 transition-transform ${!outputCollapsed ? 'rotate-90' : ''}`} />
                      <Leaf className="h-5 w-5 text-green-600" />
                      <span>Outputs ({totalOutputs})</span>
                    </div>

                    {isEditMode && isEditable && (
                      <Popover open={isOutputPopoverOpen} onOpenChange={setIsOutputPopoverOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            data-testid="add-output-flow-button"
                            onClick={(e) => e.stopPropagation()}
                            className="h-7"
                          >
                            <Plus className="h-4 w-4 mr-1" />
                            Add Flow
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[340px]" align="end" onClick={(e) => e.stopPropagation()}>
                          <div className="space-y-2">
                            {/* Search Input */}
                            <div className="relative">
                              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                placeholder="Search activities..."
                                value={outputSearchTerm}
                                onChange={(e) => setOutputSearchTerm(e.target.value)}
                                className="pl-8"
                              />
                              {isOutputSearching && (
                                <Loader2 className="absolute right-2 top-2.5 h-4 w-4 animate-spin text-muted-foreground" />
                              )}
                            </div>

                            {/* Note: Output always uses production type */}
                            <div className="text-xs text-muted-foreground px-1">
                              Adding as: <span className="font-medium">Production</span>
                            </div>

                            {/* Search Results */}
                            <ScrollArea className="h-[200px]">
                              <div className="space-y-1">
                                {outputSearchResults.map((activity) => (
                                  <div
                                    key={`${activity.database}-${activity.code}`}
                                    className="flex items-center justify-between rounded-lg border p-2 hover:bg-muted/50 cursor-pointer"
                                    onClick={() => handleAddFromOutputPopover(activity)}
                                  >
                                    <div className="flex-1 min-w-0">
                                      <p className="font-medium text-sm truncate">{activity.name}</p>
                                      <p className="text-xs text-muted-foreground">
                                        {activity.database} • {activity.location || 'Global'}
                                      </p>
                                    </div>
                                    <Button size="sm" className="ml-2 h-7">
                                      Add
                                    </Button>
                                  </div>
                                ))}
                                {outputSearchTerm.length >= 2 && outputSearchResults.length === 0 && !isOutputSearching && (
                                  <p className="text-sm text-center text-muted-foreground py-4">
                                    No activities found
                                  </p>
                                )}
                                {outputSearchTerm.length < 2 && (
                                  <p className="text-sm text-center text-muted-foreground py-4">
                                    Type at least 2 characters to search
                                  </p>
                                )}
                              </div>
                            </ScrollArea>
                          </div>
                        </PopoverContent>
                      </Popover>
                    )}
                  </CardTitle>
                </CardHeader>

                {!outputCollapsed && totalOutputs > 0 && (
                  <CardContent className="pt-4">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <Package className="h-4 w-4 text-green-600" />
                        <span className="text-sm font-medium">Production</span>
                        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
                          {exchanges.production.length}
                        </Badge>
                      </div>
                      <table className="w-full text-sm [&_tr]:border-b [&_tr]:border-dashed [&_tr:last-child]:border-0">
                        <tbody>
                          {exchanges.production.map((ex, idx) =>
                            renderExchangeRow(ex as ExchangeDisplay, idx)
                          )}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                )}

                {!outputCollapsed && totalOutputs === 0 && (
                  <CardContent className="pt-4">
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No output flows
                    </p>
                  </CardContent>
                )}
              </Card>
            </div>

            {/* Summary Info */}
            <div className="mt-4 text-xs text-muted-foreground">
              <p>Total flows: {totalInputs + totalOutputs} ({totalInputs} inputs, {totalOutputs} outputs)</p>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Add Exchange Drawer */}
      {isEditable && (
        <AddExchangeDrawer
          isOpen={isAddDrawerOpen}
          onClose={() => setIsAddDrawerOpen(false)}
          onAdd={handleAddExchange}
          activityDatabase={activityDatabase}
          activityCode={activityCode}
        />
      )}
    </>
  )
}
