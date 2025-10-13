/**
 * Impact Assessment Section Component
 *
 * Features:
 * - Auto-calculates LCA on mount using useAutoCalculateLCA hook
 * - Shows loading skeleton while calculating
 * - Large number display format
 * - Collapsible with chevron icon
 * - Grid of impact cards
 */

import { ChevronRight, Zap, AlertCircle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAutoCalculateLCA } from '@/hooks/useAutoCalculateLCA'
import type { Activity } from '@/types/api'

interface ImpactAssessmentSectionProps {
  activity: Activity
  isCollapsed: boolean
  onToggle: () => void
}

export function ImpactAssessmentSection({
  activity,
  isCollapsed,
  onToggle
}: ImpactAssessmentSectionProps) {
  const { results, loading, error, selectedMethod } = useAutoCalculateLCA(activity)

  return (
    <Card>
      <CardHeader className="cursor-pointer" onClick={onToggle}>
        <CardTitle className="flex items-center gap-2">
          <ChevronRight className={`h-5 w-5 transition-transform ${!isCollapsed ? 'rotate-90' : ''}`} />
          <Zap className="h-5 w-5 text-primary" />
          <span>Impact Assessment</span>
        </CardTitle>
      </CardHeader>

      {!isCollapsed && (
        <CardContent>
          {loading && (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          )}

          {error && (
            <div className="bg-destructive/10 border border-destructive text-destructive px-4 py-3 rounded flex items-start gap-3">
              <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Calculation Error</p>
                <p className="text-sm mt-1">{error}</p>
              </div>
            </div>
          )}

          {results && selectedMethod && (
            <div className="space-y-6">
              {/* Total Impact Score - Large Display */}
              <div className="bg-primary/5 rounded-lg p-6 border border-primary/20">
                <div className="text-sm font-medium text-muted-foreground mb-2">
                  Total Environmental Impact
                </div>
                <div className="space-y-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-primary">
                      {results.results.total_score.toExponential(3)}
                    </span>
                    <span className="text-xl text-muted-foreground">
                      {selectedMethod.unit}
                    </span>
                  </div>
                  <p className="text-lg text-muted-foreground">
                    per {results.functional_unit.amount} {results.functional_unit.unit}
                  </p>
                </div>
              </div>

              {/* Method Information */}
              <div className="space-y-2">
                <div className="text-sm font-medium text-muted-foreground">
                  Assessment Method
                </div>
                <div className="bg-muted/30 rounded-lg p-4">
                  <div className="font-medium">{selectedMethod.display_name}</div>
                  {selectedMethod.description && (
                    <p className="text-sm text-muted-foreground mt-1">
                      {selectedMethod.description}
                    </p>
                  )}
                </div>
              </div>

              {/* Top Contributors Summary */}
              {results.contributions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-sm font-medium text-muted-foreground">
                    Top Contributing Processes
                  </div>
                  <div className="space-y-2">
                    {results.contributions.slice(0, 5).map((contrib, index) => (
                      <div
                        key={`${contrib.database}-${contrib.activity_key[1]}`}
                        className="bg-muted/30 rounded-lg p-3 hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-muted-foreground">
                                #{index + 1}
                              </span>
                              <p className="font-medium truncate">{contrib.activity_name}</p>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {contrib.database} · {contrib.location || 'Global'}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 flex-shrink-0">
                            <div className="w-24 bg-muted rounded-full h-2">
                              <div
                                className="bg-primary h-2 rounded-full"
                                style={{
                                  width: `${Math.min(Math.abs(contrib.contribution_percent), 100)}%`
                                }}
                              />
                            </div>
                            <span className="font-medium text-sm min-w-[50px] text-right">
                              {Math.abs(contrib.contribution_percent).toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Functional Unit Info */}
              <div className="text-xs text-muted-foreground border-t pt-4">
                <p>
                  Calculated for: <span className="font-medium">{results.functional_unit.activity_name}</span>
                </p>
              </div>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  )
}
