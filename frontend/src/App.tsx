/**
 * Main Application Component - Refactored with Sidebar Layout
 *
 * Uses shadcn/ui Sidebar for navigation with:
 * - Projects in sidebar
 * - Search in top bar
 * - Databases and Activities in main content area
 */

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from './stores/appStore'
import { api } from './services/api'
import type { Activity, ActivityDetail } from './types/api'
import { AppLayout } from './components/AppLayout'
import { DatabasesPanel } from './components/DatabasesPanel'
import { ActivitiesPanel } from './components/ActivitiesPanel'
import { ActivityDetailSheet } from './components/ActivityDetailSheet'
import './index.css'

function App() {
  const { projects, currentProject, databases, fetchProjects, switchProject, isLoading, error } = useAppStore()
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [allActivities, setAllActivities] = useState<Activity[]>([])
  const [search, setSearch] = useState('')
  const [loadingActivities, setLoadingActivities] = useState(false)

  // Activity detail modal state
  const [selectedActivity, setSelectedActivity] = useState<ActivityDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Fetch projects on mount
  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  const loadAllActivities = useCallback(async () => {
    if (!selectedDatabase) return

    setLoadingActivities(true)
    try {
      const result = await api.getActivities(selectedDatabase, 0, 10000)
      setAllActivities(result.activities)
      setSearch('')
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

  const handleProjectSwitch = async (projectName: string) => {
    if (projectName === currentProject?.name) return
    await switchProject(projectName)
    setSelectedDatabase('')
    setAllActivities([])
    setSearch('')
  }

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
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="bg-destructive/10 border border-destructive text-destructive px-4 py-3 rounded">
          <strong>Error:</strong> {error}
        </div>
      </div>
    )
  }

  return (
    <AppLayout
      projects={projects}
      currentProject={currentProject?.name || null}
      onProjectSwitch={handleProjectSwitch}
      searchQuery={search}
      onSearchChange={setSearch}
    >
      <div className="space-y-6">
        {/* Databases Panel */}
        {currentProject && (
          <DatabasesPanel
            databases={databases}
            selectedDatabase={selectedDatabase}
            onSelectDatabase={setSelectedDatabase}
          />
        )}

        {/* Activities Panel */}
        {selectedDatabase && (
          <ActivitiesPanel
            activities={allActivities}
            selectedDatabase={selectedDatabase}
            searchQuery={search}
            isLoading={loadingActivities}
            onActivityClick={handleActivityClick}
          />
        )}
      </div>

      {/* Activity Detail Sheet (Side Panel) */}
      <ActivityDetailSheet
        activity={selectedActivity}
        isOpen={!!selectedActivity}
        onClose={closeModal}
      />

      {/* Loading Modal */}
      {loadingDetail && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card rounded-lg p-6">
            <p className="text-lg">Loading activity details...</p>
          </div>
        </div>
      )}
    </AppLayout>
  )
}

export default App
