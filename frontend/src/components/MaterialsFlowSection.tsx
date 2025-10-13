/**
 * Materials Flow Section Component
 *
 * Features:
 * - Two-column grid layout for Input/Output
 * - Color-coded badges for exchange types
 * - Collapsible tables with dashed borders
 * - Icons based on exchange type
 * - Separates production, technosphere, and biosphere flows
 */

import { useState } from 'react'
import { ChevronRight, Package, ArrowRightLeft, Network, Droplets, Leaf } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { ExchangesByType } from '@/types/api'

// Extended Exchange type with all fields that may come from backend
interface ExchangeDisplay {
  amount: number
  unit: string
  name?: string
  input_name?: string
  location?: string
  input_location?: string
  categories?: string[]
}

interface MaterialsFlowSectionProps {
  exchanges: ExchangesByType
  isCollapsed: boolean
  onToggle: () => void
}

export function MaterialsFlowSection({
  exchanges,
  isCollapsed,
  onToggle
}: MaterialsFlowSectionProps) {
  const [inputCollapsed, setInputCollapsed] = useState(false)
  const [outputCollapsed, setOutputCollapsed] = useState(false)

  // Helper function to get exchange name
  const getExchangeName = (ex: ExchangeDisplay): string => {
    return ex.name || ex.input_name || 'Unknown'
  }

  // Helper function to get exchange location
  const getExchangeLocation = (ex: ExchangeDisplay): string | undefined => {
    return ex.location || ex.input_location
  }

  // Separate inputs and outputs
  const inputs = [...exchanges.technosphere, ...exchanges.biosphere]
  const outputs = exchanges.production

  const totalInputs = inputs.length
  const totalOutputs = outputs.length

  return (
    <Card>
      <CardHeader className="cursor-pointer" onClick={onToggle}>
        <CardTitle className="flex items-center gap-2">
          <ChevronRight className={`h-5 w-5 transition-transform ${!isCollapsed ? 'rotate-90' : ''}`} />
          <ArrowRightLeft className="h-5 w-5 text-primary" />
          <span>Materials Flow</span>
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
                            {exchanges.technosphere.map((ex, idx) => (
                              <tr key={idx} className="hover:bg-muted/30">
                                <td className="py-2 pr-2">
                                  <div className="font-medium">{getExchangeName(ex as ExchangeDisplay)}</div>
                                  {getExchangeLocation(ex as ExchangeDisplay) && (
                                    <div className="text-xs text-muted-foreground">
                                      {getExchangeLocation(ex as ExchangeDisplay)}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 text-right whitespace-nowrap font-mono">
                                  <div className="font-medium">{ex.amount.toExponential(2)}</div>
                                  <div className="text-xs text-muted-foreground">{ex.unit}</div>
                                </td>
                              </tr>
                            ))}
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
                            {exchanges.biosphere.map((ex, idx) => (
                              <tr key={idx} className="hover:bg-muted/30">
                                <td className="py-2 pr-2">
                                  <div className="font-medium">{getExchangeName(ex as ExchangeDisplay)}</div>
                                  {(ex as ExchangeDisplay).categories && (
                                    <div className="text-xs text-muted-foreground">
                                      {(ex as ExchangeDisplay).categories!.join(' / ')}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 text-right whitespace-nowrap font-mono">
                                  <div className="font-medium">{ex.amount.toExponential(2)}</div>
                                  <div className="text-xs text-muted-foreground">{ex.unit}</div>
                                </td>
                              </tr>
                            ))}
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
                        {exchanges.production.map((ex, idx) => (
                          <tr key={idx} className="hover:bg-muted/30">
                            <td className="py-2 pr-2">
                              <div className="font-medium">{getExchangeName(ex as ExchangeDisplay)}</div>
                            </td>
                            <td className="py-2 text-right whitespace-nowrap font-mono">
                              <div className="font-medium">{ex.amount.toExponential(2)}</div>
                              <div className="text-xs text-muted-foreground">{ex.unit}</div>
                            </td>
                          </tr>
                        ))}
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
  )
}
