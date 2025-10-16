/**
 * Activities Panel Component
 *
 * Displays activities table with pagination and search
 */

import { useState } from 'react'
import Fuse from 'fuse.js'
import type { Activity } from '@/types/api'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ActivityFilters, type ActivityFilterState } from '@/components/ActivityFilters'

interface ActivitiesPanelProps {
  activities: Activity[]
  selectedDatabase: string | null
  searchQuery: string
  isLoading: boolean
  onActivityClick: (activity: Activity) => void
  // Filter props
  filters?: ActivityFilterState
  onFiltersChange?: (filters: ActivityFilterState) => void
}

export function ActivitiesPanel({
  activities,
  selectedDatabase,
  searchQuery,
  isLoading,
  onActivityClick,
  filters = { location: null, unit: null },
  onFiltersChange,
}: ActivitiesPanelProps) {
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 50

  // Fuzzy search setup
  const fuse = new Fuse(activities, {
    keys: ['name', 'code'],
    threshold: 0.3,
    includeScore: true,
  })

  // Filter activities by search
  let filteredActivities = searchQuery
    ? fuse.search(searchQuery).map((result) => result.item)
    : activities

  // Apply additional filters
  if (filters.location) {
    filteredActivities = filteredActivities.filter(a => a.location === filters.location)
  }
  if (filters.unit) {
    filteredActivities = filteredActivities.filter(a => a.unit === filters.unit)
  }

  // Pagination
  const totalPages = Math.ceil(filteredActivities.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const currentActivities = filteredActivities.slice(startIndex, endIndex)

  // Reset to page 1 when search changes
  // useEffect(() => {
  //   setCurrentPage(1)
  // }, [searchQuery])

  // Pagination handlers
  const goToFirstPage = () => setCurrentPage(1)
  const goToPreviousPage = () => setCurrentPage((prev) => Math.max(1, prev - 1))
  const goToNextPage = () => setCurrentPage((prev) => Math.min(totalPages, prev + 1))
  const goToLastPage = () => setCurrentPage(totalPages)

  if (!selectedDatabase) {
    return (
      <div className="rounded-lg border border-border bg-card">
        <div className="p-8 text-center text-muted-foreground">
          Select a database to view activities
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="border-b border-border p-4">
        <h2 className="text-lg font-semibold">Activities</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {filteredActivities.length} activit{filteredActivities.length !== 1 ? 'ies' : 'y'}
          {searchQuery && ` matching "${searchQuery}"`}
        </p>
      </div>

      <div className="p-4 space-y-4">
        {/* Filter Component */}
        {onFiltersChange && activities.length > 0 && (
          <ActivityFilters
            activities={activities}
            filters={filters}
            onFiltersChange={onFiltersChange}
          />
        )}

        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">
            Loading activities...
          </div>
        ) : currentActivities.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {searchQuery ? 'No activities match your search' : 'No activities found'}
          </div>
        ) : (
          <>
            {/* Activities Table */}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border text-left text-sm font-medium text-muted-foreground">
                    <th className="pb-2 pr-4">Name</th>
                    <th className="pb-2 pr-4">Location</th>
                    <th className="pb-2 pr-4">Unit</th>
                    <th className="pb-2">Database</th>
                  </tr>
                </thead>
                <tbody>
                  {currentActivities.map((activity) => (
                    <tr
                      key={activity.code}
                      onClick={() => onActivityClick(activity)}
                      className="border-b border-border cursor-pointer hover:bg-accent transition-colors"
                      data-testid={`activity-row-${activity.code}`}
                    >
                      <td className="py-3 pr-4">
                        <div className="font-medium">{activity.name}</div>
                      </td>
                      <td className="py-3 pr-4 text-sm text-muted-foreground">
                        {activity.location || '—'}
                      </td>
                      <td className="py-3 pr-4 text-sm text-muted-foreground">
                        {activity.unit}
                      </td>
                      <td className="py-3 text-sm text-muted-foreground">
                        {activity.database}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
                <div className="text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages} ({filteredActivities.length} total)
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={goToFirstPage}
                    disabled={currentPage === 1}
                    data-testid="pagination-first"
                  >
                    <ChevronsLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={goToPreviousPage}
                    disabled={currentPage === 1}
                    data-testid="pagination-prev"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={goToNextPage}
                    disabled={currentPage === totalPages}
                    data-testid="pagination-next"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={goToLastPage}
                    disabled={currentPage === totalPages}
                    data-testid="pagination-last"
                  >
                    <ChevronsRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
