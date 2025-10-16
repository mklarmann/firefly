/**
 * Browser FWe Simple - Simplified Version Without Comparison
 *
 * Features:
 * - Activity filters (Location, Unit)
 * - Multi-method LCA results in activity detail
 * - Fast and responsive
 * - No comparison mode
 */

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '@/stores/appStore'
import { useDatabaseSelection } from '@/hooks/useDatabaseSelection'
import { api } from '@/services/api'
import type { Activity, ActivityDetail } from '@/types/api'
import { DatabasesPanel } from '@/components/DatabasesPanel'
import { ActivitiesPanel } from '@/components/ActivitiesPanel'
import { ActivityDetailSheet } from '@/components/ActivityDetailSheet'
import { useActivitySearch } from '@/hooks/useActivitySearch'
import { ActivitySearchInput } from '@/components/ActivitySearchInput'
import type { ActivityFilterState } from '@/components/ActivityFilters'

export function BrowserFWeSimple() {
  const { currentProject, databases, fetchProjects, isLoading, error } = useAppStore()
  const { selectedDatabase, setSelectedDatabase } = useDatabaseSelection()
  const [allActivities, setAllActivities] = useState<Activity[]>([])
  const [loadingActivities, setLoadingActivities] = useState(false)

  // Local activity search with Fuse.js
  const {
    searchQuery,
    setSearchQuery,
    filteredActivities,
    totalActivities,
    isSearching,
  } = useActivitySearch({
    activities: allActivities,
    threshold: 0.4,
    distance: 100,
    minMatchCharLength: 2,
  })

  // Activity detail modal state
  const [selectedActivity, setSelectedActivity] = useState<ActivityDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Filter state
  const [filters, setFilters] = useState<ActivityFilterState>({ location: null, unit: null })

  // Fetch projects on mount
  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  const loadAllActivities = useCallback(async () => {
    if (!selectedDatabase || !currentProject) return

    setLoadingActivities(true)
    setSearchQuery('') // Reset search when switching databases
    try {
      const result = await api.getActivities(selectedDatabase)
      setAllActivities(result.activities)
    } catch (err) {
      console.error('Failed to load activities:', err)
    } finally {
      setLoadingActivities(false)
    }
  }, [selectedDatabase, currentProject, setSearchQuery])

  useEffect(() => {
    if (selectedDatabase) {
      loadAllActivities()
    }
  }, [selectedDatabase, loadAllActivities])

  const handleActivityClick = async (activity: Activity) => {
    setLoadingDetail(true)
    try {
      const detail = await api.getActivity(activity.database, activity.code)
      setSelectedActivity(detail)
    } catch (err) {
      console.error('Failed to load activity detail:', err)
    } finally {
      setLoadingDetail(false)
    }
  }

  const closeModal = () => {
    setSelectedActivity(null)
  }

  // Loading and error states
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="bg-destructive/10 border border-destructive text-destructive px-4 py-3 rounded">
          <strong>Error:</strong> {error}
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-6">
        {/* Databases Panel */}
        {currentProject && (
          <DatabasesPanel
            databases={databases}
            selectedDatabase={selectedDatabase}
            onSelectDatabase={setSelectedDatabase}
          />
        )}

        {/* Activity Search - Only shown when database is selected */}
        {selectedDatabase && !loadingActivities && (
          <div className="rounded-lg border border-border bg-card p-4">
            <ActivitySearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              filteredCount={filteredActivities.length}
              totalCount={totalActivities}
              isSearching={isSearching}
              placeholder="Search activities..."
              testId="browser-fwe-simple-search"
            />
          </div>
        )}

        {/* Activities Panel with Filters */}
        {selectedDatabase && (
          <ActivitiesPanel
            activities={allActivities}
            selectedDatabase={selectedDatabase}
            searchQuery={searchQuery}
            isLoading={loadingActivities}
            onActivityClick={handleActivityClick}
            filters={filters}
            onFiltersChange={setFilters}
          />
        )}
      </div>

      {/* Activity Detail Sheet (Side Panel) with Multi-Method LCA */}
      <ActivityDetailSheet
        activity={selectedActivity}
        isOpen={!!selectedActivity}
        onClose={closeModal}
        onActivityUpdate={setSelectedActivity}
      />

      {/* Loading Modal */}
      {loadingDetail && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card rounded-lg p-6">
            <p className="text-lg">Loading activity details...</p>
          </div>
        </div>
      )}
    </>
  )
}

export default BrowserFWeSimple
