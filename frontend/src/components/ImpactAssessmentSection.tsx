/**
 * Impact Assessment Section Component
 *
 * Features:
 * - Auto-calculates LCA on mount using useAutoCalculateLCA hook
 * - Searchable method selector (combobox) for filtering many methods
 * - Shows loading skeleton while calculating
 * - Large number display format
 * - Collapsible with chevron icon
 * - Displays top contributing processes
 */

import { useState } from 'react'
import { ChevronRight, Zap, AlertCircle, Check, ChevronsUpDown, Target, FileText, Star, Filter } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { useAutoCalculateLCA } from '@/hooks/useAutoCalculateLCA'
import { isRecommendedMethod, getMethodCategory, getCategoryLabel, filterMethods } from '@/utils/lcaMethods'
import type { Activity } from '@/types/api'
import { formatImpactValue } from '@/utils/formatNumber'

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
  const [selectedMethodName, setSelectedMethodName] = useState<string | undefined>(undefined)
  const [open, setOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null)
  const { results, loading, error, selectedMethod, availableMethods } = useAutoCalculateLCA(
    activity,
    selectedMethodName
  )

  // Filter methods based on search query and category
  const filteredMethods = filterMethods(availableMethods, searchQuery, categoryFilter)

  // Get unique categories from available methods
  const availableCategories = Array.from(new Set(
    availableMethods.map(m => getMethodCategory(m)).filter((c): c is string => c !== null)
  ))

  return (
    <Card>
      <CardHeader className="cursor-pointer" onClick={onToggle}>
        <CardTitle className="flex items-center gap-2 justify-between">
          <div className="flex items-center gap-2">
            <ChevronRight className={`h-5 w-5 transition-transform ${!isCollapsed ? 'rotate-90' : ''}`} />
            <Zap className="h-5 w-5 text-primary" />
            <span>Impact Assessment</span>
          </div>

          {/* Method selector in header */}
          {!loading && selectedMethod && (
            <div className="flex items-center gap-4" onClick={(e) => e.stopPropagation()}>
              {/* Collapsed state summary */}
              {isCollapsed && results && (
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-primary">
                    {formatImpactValue(results.results.total_score)}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {selectedMethod.unit}
                  </span>
                </div>
              )}

              {/* Method selector button */}
              <Popover
                open={open}
                onOpenChange={(isOpen) => {
                  setOpen(isOpen)
                  if (!isOpen) {
                    setSearchQuery("")
                  }
                }}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8"
                    disabled={loading || availableMethods.length === 0}
                    data-testid="impact-method-select"
                  >
                    <Target className="h-4 w-4 mr-2" />
                    <span className="text-sm max-w-[200px] truncate">
                      {selectedMethod.display_name}
                    </span>
                    <ChevronsUpDown className="ml-2 h-3 w-3 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[450px] p-0" align="end">
                  <Command className="h-auto" shouldFilter={false}>
                    <CommandInput
                      placeholder="Search methods..."
                      value={searchQuery}
                      onValueChange={setSearchQuery}
                    />

                    {/* Category filters */}
                    {availableCategories.length > 0 && (
                      <div className="px-2 py-2 border-b">
                        <div className="flex items-center gap-1 flex-wrap">
                          <Button
                            variant={categoryFilter === null ? "default" : "ghost"}
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => setCategoryFilter(null)}
                          >
                            <Filter className="h-3 w-3 mr-1" />
                            All
                          </Button>
                          {availableCategories.map(category => (
                            <Button
                              key={category}
                              variant={categoryFilter === category ? "default" : "ghost"}
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => setCategoryFilter(category)}
                            >
                              {getCategoryLabel(category)}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}

                    <CommandList className="max-h-[350px] overflow-y-auto overscroll-contain">
                      {filteredMethods.length === 0 ? (
                        <CommandEmpty>No method found.</CommandEmpty>
                      ) : (
                        <CommandGroup>
                          {filteredMethods.map((method) => {
                            const methodKey = JSON.stringify(method.name)
                            const isSelected = selectedMethod && JSON.stringify(selectedMethod.name) === methodKey
                            const isRecommended = isRecommendedMethod(method)
                            const category = getMethodCategory(method)

                            return (
                              <CommandItem
                                key={methodKey}
                                value={method.display_name}
                                onSelect={() => {
                                  setSelectedMethodName(methodKey)
                                  setOpen(false)
                                  setCategoryFilter(null)
                                }}
                                data-testid={`impact-method-option-${method.display_name}`}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4 flex-shrink-0",
                                    isSelected ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                <div className="flex flex-col flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium truncate">
                                      {method.display_name}
                                    </span>
                                    {isRecommended && (
                                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-5">
                                        <Star className="h-2.5 w-2.5 mr-0.5 fill-current" />
                                        Recommended
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-xs text-muted-foreground">
                                      {method.unit}
                                    </span>
                                    {category && !categoryFilter && (
                                      <>
                                        <span className="text-xs text-muted-foreground">·</span>
                                        <span className="text-xs text-muted-foreground">
                                          {getCategoryLabel(category)}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </CommandItem>
                            )
                          })}
                        </CommandGroup>
                      )}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
          )}
        </CardTitle>
      </CardHeader>

      {!isCollapsed && (
        <CardContent>
          {loading && (
            <div className="space-y-6">
              {/* Total Impact Score Skeleton - matches actual layout */}
              <div className="space-y-3 py-2">
                {/* Main number + unit layout */}
                <div className="flex items-baseline gap-3">
                  {/* Impact value - matches text-5xl font-bold tracking-tight */}
                  <Skeleton className="h-[60px] w-48" />
                  {/* Unit and per-unit info */}
                  <div className="flex flex-col gap-1">
                    <Skeleton className="h-[28px] w-32" /> {/* matches text-xl */}
                    <Skeleton className="h-[20px] w-24" /> {/* matches text-sm */}
                  </div>
                </div>
                {/* Badge and process count - matches actual layout */}
                <div className="flex items-center gap-2">
                  <Skeleton className="h-[22px] w-16 rounded-full" /> {/* Badge shape */}
                  <Skeleton className="h-[20px] w-40" /> {/* "Based on X processes" */}
                </div>
              </div>

              {/* Top Contributors Skeleton - matches actual contributor cards */}
              <div className="space-y-2">
                <Skeleton className="h-[20px] w-48" /> {/* "Top Contributing Processes" title */}
                <div className="space-y-2">
                  {/* 5 contributor cards matching exact layout */}
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="bg-muted/30 rounded-lg p-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1 space-y-1">
                          <Skeleton className="h-[20px] w-3/4" /> {/* Activity name */}
                          <Skeleton className="h-[16px] w-1/2" /> {/* Database · Location */}
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <Skeleton className="h-2 w-24 rounded-full" /> {/* Progress bar */}
                          <Skeleton className="h-[20px] w-[50px]" /> {/* Percentage */}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Method Attribution Skeleton */}
              <div className="border-t pt-4 space-y-3">
                <div className="flex items-start gap-2">
                  <Skeleton className="h-4 w-4 rounded" /> {/* FileText icon */}
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-[20px] w-64" /> {/* Method name */}
                    <Skeleton className="h-[16px] w-full" /> {/* Description line 1 */}
                    <Skeleton className="h-[16px] w-3/4" /> {/* Description line 2 */}
                  </div>
                </div>
                <Skeleton className="h-[16px] w-56" /> {/* Functional unit info */}
              </div>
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
              {/* Total Impact Score - Simplified Display */}
              <div className="space-y-3 py-2">
                <div className="flex items-baseline gap-3">
                  <span className="text-5xl font-bold tracking-tight">
                    {formatImpactValue(results.results.total_score)}
                  </span>
                  <div className="flex flex-col">
                    <span className="text-xl font-medium text-muted-foreground">
                      {selectedMethod.unit}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      per {results.functional_unit.amount} {results.functional_unit.unit}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Badge variant="secondary">Median</Badge>
                  <span>Based on {results.contributions.length} processes</span>
                </div>
              </div>

              {/* Benchmark Comparison - Placeholder for future implementation */}
              {/* Uncomment when benchmark data is available from backend */}
              {/*
              {results.benchmark && (
                <div className="bg-gradient-to-br from-green-50 to-blue-50 dark:from-green-950/20 dark:to-blue-950/20 rounded-lg p-4 border border-green-200 dark:border-green-800">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Badge className="bg-green-600 text-white text-lg px-3 py-1">
                        {results.benchmark.rating}
                      </Badge>
                      <div>
                        <p className="font-semibold">
                          {Math.abs(results.benchmark.percentDifference)}% lower impact
                        </p>
                        <p className="text-sm text-muted-foreground">
                          vs. industry average
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-green-600 text-green-600">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Verified
                    </Badge>
                  </div>
                  <div className="mt-3">
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-green-600 h-2 rounded-full transition-all"
                        style={{ width: `${results.benchmark.percentile}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Better than {results.benchmark.percentile}% of similar products
                    </p>
                  </div>
                </div>
              )}
              */}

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

              {/* Method Attribution Section */}
              <div className="border-t pt-4 space-y-3">
                <div className="flex items-start gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium text-foreground">{selectedMethod.display_name}</span>
                      {selectedMethod.abbreviation && (
                        <>
                          <span className="text-muted-foreground">·</span>
                          <span className="text-muted-foreground">{selectedMethod.abbreviation}</span>
                        </>
                      )}
                    </div>
                    {selectedMethod.description && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {selectedMethod.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Functional Unit Info */}
                <div className="text-xs text-muted-foreground">
                  <p>
                    Calculated for: <span className="font-medium">{results.functional_unit.activity_name}</span>
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  )
}
