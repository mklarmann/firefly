/**
 * Activity Filter Form Component
 *
 * Provides advanced filtering options for activities
 */

import { useState } from 'react'
import { Search, X, Filter, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'

export interface FilterOptions {
  searchQuery: string
  location?: string
  unit?: string
  onlyWithExchanges?: boolean
}

interface ActivityFilterFormProps {
  onFilterChange: (filters: FilterOptions) => void
  availableLocations: string[]
  availableUnits: string[]
}

export function ActivityFilterForm({
  onFilterChange,
  availableLocations = [],
  availableUnits = []
}: ActivityFilterFormProps) {
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [filters, setFilters] = useState<FilterOptions>({
    searchQuery: '',
    onlyWithExchanges: false
  })

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const updatedFilters = {
      ...filters,
      searchQuery: e.target.value
    }
    setFilters(updatedFilters)
    onFilterChange(updatedFilters)
  }

  const handleFilterChange = (key: keyof FilterOptions, value: string | boolean | undefined) => {
    const updatedFilters = {
      ...filters,
      [key]: value
    }
    setFilters(updatedFilters)
    onFilterChange(updatedFilters)
  }

  const clearFilters = () => {
    const resetFilters = {
      searchQuery: '',
      location: undefined,
      unit: undefined,
      onlyWithExchanges: false
    }
    setFilters(resetFilters)
    onFilterChange(resetFilters)
  }

  return (
    <div className="space-y-2 py-1">
      <div className="flex items-center space-x-2">
        <div className="relative flex-grow">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search activities..."
            className="pl-8"
            value={filters.searchQuery}
            onChange={handleSearchChange}
          />
          {filters.searchQuery && (
            <button
              type="button"
              onClick={() => handleFilterChange('searchQuery', '')}
              className="absolute right-2.5 top-2.5 h-4 w-4 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Button 
          variant="outline" 
          size="icon" 
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex items-center gap-1"
        >
          <Filter className="h-4 w-4" />
          {showAdvanced ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </Button>
      </div>

      {showAdvanced && (
        <div className="border rounded-md p-3 space-y-3 bg-card">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="location-filter">Location</Label>
              <Select
                value={filters.location || ''}
                onValueChange={(value) => handleFilterChange('location', value || undefined)}
              >
                <SelectTrigger id="location-filter">
                  <SelectValue placeholder="All locations" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All locations</SelectItem>
                  {availableLocations.map((loc) => (
                    <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="unit-filter">Unit</Label>
              <Select
                value={filters.unit || ''}
                onValueChange={(value) => handleFilterChange('unit', value || undefined)}
              >
                <SelectTrigger id="unit-filter">
                  <SelectValue placeholder="All units" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">All units</SelectItem>
                  {availableUnits.map((unit) => (
                    <SelectItem key={unit} value={unit}>{unit}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox 
              id="exchanges-filter" 
              checked={filters.onlyWithExchanges}
              onCheckedChange={(checked) => 
                handleFilterChange('onlyWithExchanges', checked === true)
              }
            />
            <Label htmlFor="exchanges-filter" className="text-sm">
              Only show activities with exchanges
            </Label>
          </div>

          <Separator className="my-2" />

          <div className="flex justify-end">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={clearFilters}
              className="text-xs"
            >
              Clear filters
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}