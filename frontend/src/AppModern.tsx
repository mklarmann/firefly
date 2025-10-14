/**
 * Modern UI - Component-based with shadcn/ui and LCA Calculations
 *
 * Features:
 * - Component-based architecture (AppLayout, DatabasesPanel, ActivitiesPanel)
 * - LCA calculation dialogs
 * - shadcn/ui sidebar navigation
 * - Modern responsive design
 */

import { useEffect, useState, useMemo, useCallback } from 'react'
import { useAppStore } from './stores/appStore'
import { api } from './services/api'
import type { Activity, ActivityDetail, LCAResponse } from './types/api'
import { AppLayout } from './components/AppLayout'
import { DatabasesPanel } from './components/DatabasesPanel'
import { ActivitiesPanel } from './components/ActivitiesPanel'
import { LCACalculationDialog } from './components/LCACalculationDialog'
import { LCAResultsDialog } from './components/LCAResultsDialog'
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

  // LCA calculation state
  const [showLCADialog, setShowLCADialog] = useState(false)
  const [lcaActivity, setLcaActivity] = useState<Activity | null>(null)
  const [lcaResults, setLcaResults] = useState<LCAResponse | null>(null)
  const [showLCAResults, setShowLCAResults] = useState(false)

  // Fetch projects on mount
  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  const loadAllActivities = useCallback(async () => {
    if (!selectedDatabase || !currentProject) return

    setLoadingActivities(true)
    try {
      const result = await api.getActivities(currentProject.name, selectedDatabase, 0, 10000)
      setAllActivities(result.activities)
      setSearch('')
    } catch (err) {
      console.error('Failed to load activities:', err)
    } finally {
      setLoadingActivities(false)
    }
  }, [selectedDatabase, currentProject])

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
    if (!currentProject) return
    setLoadingDetail(true)
    try {
      const detail = await api.getActivity(currentProject.name, activity.database, activity.code)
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

  const handleCalculateLCA = (activity: Activity) => {
    setLcaActivity(activity)
    setShowLCADialog(true)
  }

  const handleLCAResultsReady = (results: LCAResponse) => {
    setLcaResults(results)
    setShowLCAResults(true)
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

      {/* Activity Detail Modal */}
      {selectedActivity && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          onClick={closeModal}
        >
          <div
            className="bg-card rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="sticky top-0 bg-card border-b border-border px-6 py-4">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-xl font-bold">{selectedActivity.name}</h2>
                <button
                  onClick={closeModal}
                  className="text-muted-foreground hover:text-foreground text-2xl"
                >
                  ×
                </button>
              </div>
              <button
                onClick={() => handleCalculateLCA({
                  key: selectedActivity.key,
                  name: selectedActivity.name,
                  code: selectedActivity.code,
                  unit: selectedActivity.unit,
                  location: selectedActivity.location,
                  database: selectedActivity.database,
                })}
                className="px-4 py-2 bg-primary text-primary-foreground rounded hover:bg-primary/90 text-sm"
                data-testid="calculate-lca-button"
              >
                Calculate LCA
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <p className="text-sm text-muted-foreground">Code</p>
                  <p className="font-medium">{selectedActivity.code}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Database</p>
                  <p className="font-medium">{selectedActivity.database}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Location</p>
                  <p className="font-medium">{selectedActivity.location}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Unit</p>
                  <p className="font-medium">{selectedActivity.unit}</p>
                </div>
              </div>

              {/* Exchanges Section */}
              <div className="space-y-6">
                {/* Production Exchanges */}
                {selectedActivity.exchanges.production.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3 text-green-700 dark:text-green-400">
                      Production ({selectedActivity.exchanges.production.length})
                    </h3>
                    <div className="space-y-2">
                      {selectedActivity.exchanges.production.map((ex, idx) => (
                        <div key={idx} className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded p-3">
                          <p className="font-medium">{ex.name}</p>
                          <p className="text-sm text-muted-foreground">
                            Amount: {ex.amount} {ex.unit}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Technosphere Exchanges */}
                {selectedActivity.exchanges.technosphere.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3 text-blue-700 dark:text-blue-400">
                      Technosphere ({selectedActivity.exchanges.technosphere.length})
                    </h3>
                    <div className="space-y-2">
                      {selectedActivity.exchanges.technosphere.map((ex, idx) => (
                        <div key={idx} className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded p-3">
                          <p className="font-medium">{ex.name}</p>
                          <p className="text-sm text-muted-foreground">
                            Amount: {ex.amount} {ex.unit}
                          </p>
                          {ex.location && (
                            <p className="text-xs text-muted-foreground">Location: {ex.location}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Biosphere Exchanges */}
                {selectedActivity.exchanges.biosphere.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3 text-amber-700 dark:text-amber-400">
                      Biosphere ({selectedActivity.exchanges.biosphere.length})
                    </h3>
                    <div className="space-y-2">
                      {selectedActivity.exchanges.biosphere.map((ex, idx) => (
                        <div key={idx} className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded p-3">
                          <p className="font-medium">{ex.name}</p>
                          <p className="text-sm text-muted-foreground">
                            Amount: {ex.amount} {ex.unit}
                          </p>
                          {ex.categories && (
                            <p className="text-xs text-muted-foreground">
                              Categories: {ex.categories.join(' / ')}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Loading Modal */}
      {loadingDetail && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card rounded-lg p-6">
            <p className="text-lg">Loading activity details...</p>
          </div>
        </div>
      )}

      {/* LCA Calculation Dialog */}
      <LCACalculationDialog
        activity={lcaActivity}
        isOpen={showLCADialog}
        onClose={() => setShowLCADialog(false)}
        onResultsReady={handleLCAResultsReady}
      />

      {/* LCA Results Dialog */}
      <LCAResultsDialog
        results={lcaResults}
        isOpen={showLCAResults}
        onClose={() => setShowLCAResults(false)}
      />
    </AppLayout>
  )
}

export default App

