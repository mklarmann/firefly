/**
 * Browser V1 - Current Implementation
 *
 * Side panel implementation with auto-calculating LCA
 * - Projects switcher in top bar
 * - Search functionality
 * - Databases grid
 * - Activities table
 * - Advanced filtering for activities
 */

import { useEffect, useState, useCallback, useMemo } from 'react'
import { useAppStore } from '@/stores/appStore'
import { useSearch } from '@/contexts/SearchContext'
import { api } from '@/services/api'
import type { Activity, ActivityDetail } from '@/types/api'
import { DatabasesPanel } from '@/components/DatabasesPanel'
import { ActivitiesPanel } from '@/components/ActivitiesPanel'
import { ActivityDetailSheet } from '@/components/ActivityDetailSheet'
import { ActivityFilterForm } from '@/components/ActivityFilterForm'
import type { FilterOptions } from '@/components/ActivityFilterForm'

export function BrowserV1() {
  const { databases, fetchProjects, isLoading, error } = useAppStore()
  const { searchQuery } = useSearch()
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [allActivities, setAllActivities] = useState<Activity[]>([])
  const [loadingActivities, setLoadingActivities] = useState(false)
  
  // Advanced filter state
  const [filterOptions, setFilterOptions] = useState<FilterOptions>({
    searchQuery: searchQuery || '',
    location: undefined,
    unit: undefined,
    onlyWithExchanges: false
  })

  // Activity detail modal state
  const [selectedActivity, setSelectedActivity] = useState<ActivityDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Fetch projects on mount
  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  const loadAllActivities = useCallback(async () => {
    console.log('Loading activities for database:', selectedDatabase);
    if (!selectedDatabase) {
      console.log('No database selected, skipping activity load');
      return;
    }

    setLoadingActivities(true)
    try {
      console.log('Fetching activities from API...');
      const result = await api.getActivities(selectedDatabase, 0, 10000)
      console.log(`Loaded ${result.activities.length} activities:`, result);
      setAllActivities(result.activities)
    } catch (err) {
      console.error('Failed to load activities:', err)
    } finally {
      setLoadingActivities(false)
    }
  }, [selectedDatabase])

  // Update search query in filter options when it changes in the search context
  useEffect(() => {
    setFilterOptions(prev => ({
      ...prev,
      searchQuery: searchQuery || ''
    }))
  }, [searchQuery])

  useEffect(() => {
    if (selectedDatabase) {
      loadAllActivities()
    }
  }, [selectedDatabase, loadAllActivities])
  
  // Extract available locations and units for filters
  const availableLocations = useMemo(() => {
    const locations = new Set<string>()
    allActivities.forEach(activity => {
      if (activity.location) {
        locations.add(activity.location)
      }
    })
    return Array.from(locations).sort()
  }, [allActivities])
  
  const availableUnits = useMemo(() => {
    const units = new Set<string>()
    allActivities.forEach(activity => {
      if (activity.unit) {
        units.add(activity.unit)
      }
    })
    return Array.from(units).sort()
  }, [allActivities])
  
  // Handle filter changes
  const handleFilterChange = useCallback((newFilters: FilterOptions) => {
    setFilterOptions(newFilters)
  }, [])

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

  // Define hooks BEFORE any conditional returns to follow React Rules of Hooks
  const handleDatabaseCreated = useCallback(() => {
    // Refresh the databases list
    fetchProjects();
  }, [fetchProjects]);
  
  const handleActivityAdded = useCallback(() => {
    // Reload activities for the selected database
    console.log('Activity added, refreshing activities for database:', selectedDatabase);
    
    // Force refresh activities by clearing the current list first
    setAllActivities([]);
    
    // Then load all activities again
    setTimeout(() => {
      loadAllActivities();
    }, 100);
    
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
        <DatabasesPanel
          databases={databases}
          selectedDatabase={selectedDatabase}
          onSelectDatabase={setSelectedDatabase}
          onDatabaseCreated={handleDatabaseCreated}
        />

        {/* Advanced Filter Panel - only show when database is selected */}
        {selectedDatabase && (
          <div className="rounded-lg border border-border bg-card p-4">
            <ActivityFilterForm
              onFilterChange={handleFilterChange}
              availableLocations={availableLocations}
              availableUnits={availableUnits}
            />
          </div>
        )}

        {/* Activities Panel */}
        <ActivitiesPanel
          activities={allActivities}
          selectedDatabase={selectedDatabase}
          searchQuery={filterOptions.searchQuery}
          isLoading={loadingActivities}
          onActivityClick={handleActivityClick}
          onActivityAdded={handleActivityAdded}
          filterOptions={filterOptions}
        />
      </div>

      {/* Activity Detail Sheet (Side Panel) */}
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

export default BrowserV1
