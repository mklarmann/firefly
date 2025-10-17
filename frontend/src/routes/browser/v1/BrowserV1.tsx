/**
 * Browser V1 - Current Implementation
 *
 * Side panel implementation with auto-calculating LCA
 * - Projects switcher in top bar
 * - Local search functionality
 * - Databases grid
 * - Activities table
 * - Advanced filtering for activities
 */

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '@/stores/appStore'
import { api } from '@/services/api'
import type { Activity, ActivityDetail } from '@/types/api'
import { DatabasesPanel } from '@/components/DatabasesPanel'
import { ActivitiesPanel } from '@/components/ActivitiesPanel'
import { ActivityDetailSheet } from '@/components/ActivityDetailSheet'
import { useActivitySearch } from '@/hooks/useActivitySearch'
import { useDatabaseSelection } from '@/hooks/useDatabaseSelection'
import { ActivitySearchInput } from '@/components/ActivitySearchInput'
import { type ActivityFilterState } from '@/components/ActivityFilters'

export function BrowserV1() {
  const {
    currentProject,
    databases,
    fetchProjects,
    fetchDatabases,
    isLoading,
    error,
  } = useAppStore()
  const { selectedDatabase, setSelectedDatabase } = useDatabaseSelection()
  const [allActivities, setAllActivities] = useState<Activity[]>([])
  const [loadingActivities, setLoadingActivities] = useState(false)

  // Filter state for ActivityFilters component
  const [filters, setFilters] = useState<ActivityFilterState>({
    location: null,
    unit: null,
  })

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
  const [selectedActivity, setSelectedActivity] = useState<ActivityDetail | null>(
    null
  )
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [isSheetOpen, setIsSheetOpen] = useState(false)

  // Create database dialog state
  const [createDatabaseDialogOpen, setCreateDatabaseDialogOpen] = useState(false)

  // Debug: Log when isSheetOpen or selectedActivity changes
  useEffect(() => {
    console.log('[BrowserV1] isSheetOpen changed to:', isSheetOpen)
  }, [isSheetOpen])

  useEffect(() => {
    console.log('[BrowserV1] selectedActivity changed:', selectedActivity ? selectedActivity.name : 'null')
  }, [selectedActivity])

  // Fetch projects on mount
  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  const handleDatabaseCreated = useCallback(() => {
    // Refresh the databases list after creating a new database
    if (currentProject) {
      fetchDatabases()
    }
  }, [currentProject, fetchDatabases])

  const loadAllActivities = useCallback(async () => {
    console.log('Loading activities for database:', selectedDatabase);
    if (!selectedDatabase || !currentProject) {
      console.log('No database selected or no current project, skipping activity load');
      return;
    }

    setLoadingActivities(true)
    setSearchQuery('') // Reset search when switching databases
    try {
      console.log('Fetching activities from API...');
      const result = await api.getActivities(selectedDatabase)
      console.log(`Loaded ${result.activities.length} activities:`, result);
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
    if (!currentProject) return
    setLoadingDetail(true)
    try {
      const detail = await api.getActivity(activity.database, activity.code)
      setSelectedActivity(detail)
      setIsSheetOpen(true)
    } catch (err) {
      console.error('Failed to load activity detail:', err)
    } finally {
      setLoadingDetail(false)
    }
  }

  const closeModal = () => {
    console.log('[BrowserV1] closeModal called - closing sheet')
    setIsSheetOpen(false)
    // Small delay before clearing activity to allow sheet close animation
    setTimeout(() => {
      setSelectedActivity(null)
    }, 300)
  }

  const handleActivityAdded = useCallback(() => {
    // Reload activities for the selected database
    console.log('Activity added, refreshing activities for database:', selectedDatabase);

    // Directly reload activities - no timeout needed
    loadAllActivities();
  }, [loadAllActivities, selectedDatabase]);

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
            onDatabaseCreated={handleDatabaseCreated}
            createDialogOpen={createDatabaseDialogOpen}
            onCreateDialogChange={setCreateDatabaseDialogOpen}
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
              testId="browser-activities-search"
            />
          </div>
        )}

        {/* Activities Panel */}
        <ActivitiesPanel
          activities={allActivities}
          selectedDatabase={selectedDatabase}
          searchQuery={searchQuery}
          isLoading={loadingActivities}
          onActivityClick={handleActivityClick}
          onActivityAdded={handleActivityAdded}
          filters={filters}
          onFiltersChange={setFilters}
        />
      </div>

      {/* Activity Detail Sheet (Side Panel) */}
      <ActivityDetailSheet
        activity={selectedActivity}
        isOpen={isSheetOpen}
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

export default BrowserV1
