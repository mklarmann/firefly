/**
 * Activity Filters Component
 *
 * Provides filtering options for activities:
 * - Location filter (e.g., DE, US, GLO)
 * - Unit filter (e.g., kilowatt hour, kilogram)
 */

import { useMemo } from 'react'
import { Filter, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import type { Activity } from '@/types/api'

export interface ActivityFilterState {
  location: string | null
  unit: string | null
}

interface ActivityFiltersProps {
  activities: Activity[]
  filters: ActivityFilterState
  onFiltersChange: (filters: ActivityFilterState) => void
}

export function ActivityFilters({ activities, filters, onFiltersChange }: ActivityFiltersProps) {
  // Extract unique locations and units from activities
  const availableLocations = useMemo(() => {
    const locations = activities
      .map(a => a.location)
      .filter((loc): loc is string => !!loc && loc.trim() !== '')
    return Array.from(new Set(locations)).sort()
  }, [activities])

  const availableUnits = useMemo(() => {
    const units = activities.map(a => a.unit).filter(u => !!u && u.trim() !== '')
    return Array.from(new Set(units)).sort()
  }, [activities])

  // Count active filters
  const activeFilterCount = [filters.location, filters.unit].filter(Boolean).length

  // Clear all filters
  const clearFilters = () => {
    onFiltersChange({ location: null, unit: null })
  }

  // Clear individual filter
  const clearLocation = () => {
    onFiltersChange({ ...filters, location: null })
  }

  const clearUnit = () => {
    onFiltersChange({ ...filters, unit: null })
  }

  return (
    <div className="space-y-3">
      {/* Filter Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Filters</span>
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              {activeFilterCount}
            </Badge>
          )}
        </div>
        {activeFilterCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="h-7 text-xs"
          >
            Clear all
          </Button>
        )}
      </div>

      {/* Filter Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Location Filter */}
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Location</label>
          <div className="flex gap-2">
            <Select
              value={filters.location || 'all'}
              onValueChange={(value) =>
                onFiltersChange({ ...filters, location: value === 'all' ? null : value })
              }
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder="All locations" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All locations</SelectItem>
                {availableLocations.length === 0 && (
                  <SelectItem value="none" disabled>
                    No locations available
                  </SelectItem>
                )}
                {availableLocations.map((location) => (
                  <SelectItem key={location} value={location}>
                    {location}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {filters.location && (
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 flex-shrink-0"
                onClick={clearLocation}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Unit Filter */}
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">Unit</label>
          <div className="flex gap-2">
            <Select
              value={filters.unit || 'all'}
              onValueChange={(value) =>
                onFiltersChange({ ...filters, unit: value === 'all' ? null : value })
              }
            >
              <SelectTrigger className="h-9">
                <SelectValue placeholder="All units" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All units</SelectItem>
                {availableUnits.length === 0 && (
                  <SelectItem value="none" disabled>
                    No units available
                  </SelectItem>
                )}
                {availableUnits.map((unit) => (
                  <SelectItem key={unit} value={unit}>
                    {unit}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {filters.unit && (
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 flex-shrink-0"
                onClick={clearUnit}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Active Filter Tags */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {filters.location && (
            <Badge variant="secondary" className="gap-1">
              Location: {filters.location}
              <X
                className="h-3 w-3 cursor-pointer hover:text-foreground"
                onClick={clearLocation}
              />
            </Badge>
          )}
          {filters.unit && (
            <Badge variant="secondary" className="gap-1">
              Unit: {filters.unit}
              <X
                className="h-3 w-3 cursor-pointer hover:text-foreground"
                onClick={clearUnit}
              />
            </Badge>
          )}
        </div>
      )}
    </div>
  )
}
