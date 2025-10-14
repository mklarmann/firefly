/**
 * Browser V1 - Current Implementation
 *
 * Side panel implementation with auto-calculating LCA
 * - Projects switcher in top bar
 * - Search functionality
 * - Databases grid
 * - Activities table
 */

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '@/stores/appStore'
import { useSearch } from '@/contexts/SearchContext'
import { api } from '@/services/api'
import type { Activity, ActivityDetail } from '@/types/api'
import { DatabasesPanel } from '@/components/DatabasesPanel'
import { ActivitiesPanel } from '@/components/ActivitiesPanel'
import { ActivityDetailSheet } from '@/components/ActivityDetailSheet'

export function BrowserV1() {
  const { currentProject, databases, fetchProjects, isLoading, error } = useAppStore()
  const { searchQuery } = useSearch()
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [allActivities, setAllActivities] = useState<Activity[]>([])
  const [loadingActivities, setLoadingActivities] = useState(false)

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

        {/* Activities Panel */}
        <ActivitiesPanel
          activities={allActivities}
          selectedDatabase={selectedDatabase}
          searchQuery={searchQuery}
          isLoading={loadingActivities}
          onActivityClick={handleActivityClick}
          onActivityAdded={handleActivityAdded}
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
