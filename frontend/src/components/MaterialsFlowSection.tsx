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

import { useState } from 'react'
import { ChevronRight, Package, ArrowRightLeft, Network, Droplets, Leaf, Plus, Trash2, Edit, X, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { ExchangesByType, ExchangeCreate } from '@/types/api'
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
  isEditable = false
}: MaterialsFlowSectionProps) {
  const [inputCollapsed, setInputCollapsed] = useState(false)
  const [outputCollapsed, setOutputCollapsed] = useState(false)
  const [isEditMode, setIsEditMode] = useState(false)
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false)
  const [deletingExchange, setDeletingExchange] = useState<string | null>(null)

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

  // Render exchange row with optional delete button
  const renderExchangeRow = (ex: ExchangeDisplay, idx: number) => {
    const exchangeId = getExchangeId(ex)
    const isDeleting = deletingExchange === exchangeId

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
          <div className="font-medium">{ex.amount.toExponential(2)}</div>
          <div className="text-xs text-muted-foreground">{ex.unit}</div>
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
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="add-exchange-button-header"
                      onClick={() => setIsAddDrawerOpen(true)}
                      className="h-8"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Exchange
                    </Button>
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
                  </>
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
                  onClick={() => setInputCollapsed(!inputCollapsed)}
                >
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ChevronRight className={`h-4 w-4 transition-transform ${!inputCollapsed ? 'rotate-90' : ''}`} />
                    <Package className="h-5 w-5 text-blue-600" />
                    <span>Inputs ({totalInputs})</span>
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
                  onClick={() => setOutputCollapsed(!outputCollapsed)}
                >
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ChevronRight className={`h-4 w-4 transition-transform ${!outputCollapsed ? 'rotate-90' : ''}`} />
                    <Leaf className="h-5 w-5 text-green-600" />
                    <span>Outputs ({totalOutputs})</span>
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
