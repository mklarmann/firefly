import { useEffect, useState } from 'react'
import { useAppStore } from './stores/appStore'
import { api } from './services/api'
import type { Activity, ActivityDetail } from './types/api'
import './index.css'

function App() {
  const { projects, currentProject, databases, fetchProjects, switchProject, isLoading, error } = useAppStore()
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [activities, setActivities] = useState<Activity[]>([])
  const [search, setSearch] = useState('')
  const [loadingActivities, setLoadingActivities] = useState(false)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [totalActivities, setTotalActivities] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const itemsPerPage = 50

  // Activity detail modal state
  const [selectedActivity, setSelectedActivity] = useState<ActivityDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  const handleProjectSwitch = async (projectName: string) => {
    if (projectName === currentProject?.name) return // Already current
    await switchProject(projectName)
    setSelectedDatabase('') // Clear selected database when switching projects
    setActivities([]) // Clear activities
    setCurrentPage(1) // Reset pagination
  }

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  useEffect(() => {
    if (selectedDatabase) {
      setCurrentPage(1) // Reset to page 1 when database or search changes
      loadActivities(1)
    }
  }, [selectedDatabase, search])

  const loadActivities = async (page: number = currentPage) => {
    if (!selectedDatabase) return

    setLoadingActivities(true)
    try {
      const offset = (page - 1) * itemsPerPage
      const result = await api.getActivities(selectedDatabase, offset, itemsPerPage, search || undefined)
      setActivities(result.activities)
      setTotalActivities(result.pagination.total)
      setHasMore(result.pagination.has_more)
      setCurrentPage(page)
    } catch (err) {
      console.error('Failed to load activities:', err)
    } finally {
      setLoadingActivities(false)
    }
  }

  const totalPages = Math.ceil(totalActivities / itemsPerPage)

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      loadActivities(newPage)
    }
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded">
          <strong>Error:</strong> {error}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8">
          <h1 className="text-2xl font-bold text-gray-900">Web Activity Browser</h1>
          {currentProject && (
            <p className="text-sm text-gray-600 mt-1">
              Current Project: <span className="font-medium">{currentProject.name}</span>
            </p>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {/* Projects Section */}
        <section className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Projects ({projects.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project) => (
              <button
                key={project.name}
                onClick={() => handleProjectSwitch(project.name)}
                className={`border rounded-lg p-4 text-left transition w-full ${
                  project.current
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50 cursor-pointer'
                }`}
                data-testid="project-item"
                disabled={project.current}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium" data-testid="project-name">
                      {project.name}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {project.num_databases} databases
                    </p>
                  </div>
                  {project.current ? (
                    <span className="text-xs bg-blue-500 text-white px-2 py-1 rounded">
                      Current
                    </span>
                  ) : (
                    <span className="text-xs text-blue-600">
                      Click to switch
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Databases Section */}
        {currentProject && (
          <section className="bg-white rounded-lg shadow p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">
              Databases ({databases.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {databases.map((db) => (
                <button
                  key={db.name}
                  onClick={() => setSelectedDatabase(db.name)}
                  className={`border rounded-lg p-4 text-left transition ${
                    selectedDatabase === db.name
                      ? 'border-green-500 bg-green-50'
                      : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                  data-testid="database-row"
                >
                  <h3 className="font-medium" data-testid="database-name">
                    {db.name}
                  </h3>
                  <p className="text-sm text-gray-600" data-testid="database-activity-count">
                    {db.num_activities} activities
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Backend: {db.backend}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Activities Section */}
        {selectedDatabase && (
          <section className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">
                Activities in {selectedDatabase}
              </h2>
              <input
                type="text"
                placeholder="Search activities..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                data-testid="activities-search-input"
              />
            </div>

            {loadingActivities ? (
              <div className="text-center py-8" data-testid="activities-loading">
                Loading activities...
              </div>
            ) : (
              <div className="overflow-x-auto" data-testid="activities-table">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Name
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Code
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Location
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Unit
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {activities.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-6 py-4 text-center text-gray-500">
                          No activities found
                        </td>
                      </tr>
                    ) : (
                      activities.map((activity) => (
                        <tr
                          key={`${activity.key[0]}-${activity.key[1]}`}
                          onClick={() => handleActivityClick(activity)}
                          className="hover:bg-blue-50 cursor-pointer transition"
                          data-testid="activity-row"
                        >
                          <td className="px-6 py-4 text-sm" data-testid="activity-name">
                            {activity.name}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-600">
                            {activity.code}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-600">
                            {activity.location}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-600">
                            {activity.unit}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {/* Pagination Controls */}
                {totalActivities > itemsPerPage && (
                  <div className="mt-6 flex items-center justify-between border-t pt-4">
                    <div className="text-sm text-gray-700">
                      Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, totalActivities)} of {totalActivities} activities
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handlePageChange(1)}
                        disabled={currentPage === 1}
                        className="px-3 py-2 border rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                        data-testid="pagination-first"
                      >
                        First
                      </button>
                      <button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="px-3 py-2 border rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                        data-testid="pagination-prev"
                      >
                        Previous
                      </button>
                      <span className="px-4 py-2 text-sm text-gray-700">
                        Page {currentPage} of {totalPages}
                      </span>
                      <button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="px-3 py-2 border rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                        data-testid="pagination-next"
                      >
                        Next
                      </button>
                      <button
                        onClick={() => handlePageChange(totalPages)}
                        disabled={currentPage === totalPages}
                        className="px-3 py-2 border rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                        data-testid="pagination-last"
                      >
                        Last
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Activity Detail Modal */}
      {selectedActivity && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-bold">{selectedActivity.name}</h2>
              <button
                onClick={closeModal}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
            </div>

            <div className="p-6">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <p className="text-sm text-gray-600">Code</p>
                  <p className="font-medium">{selectedActivity.code}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Database</p>
                  <p className="font-medium">{selectedActivity.database}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Location</p>
                  <p className="font-medium">{selectedActivity.location}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Unit</p>
                  <p className="font-medium">{selectedActivity.unit}</p>
                </div>
              </div>

              {/* Exchanges Section */}
              <div className="space-y-6">
                {/* Production Exchanges */}
                {selectedActivity.exchanges.production.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3 text-green-700">
                      Production ({selectedActivity.exchanges.production.length})
                    </h3>
                    <div className="space-y-2">
                      {selectedActivity.exchanges.production.map((ex, idx) => (
                        <div key={idx} className="bg-green-50 border border-green-200 rounded p-3">
                          <p className="font-medium">{ex.name}</p>
                          <p className="text-sm text-gray-600">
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
                    <h3 className="text-lg font-semibold mb-3 text-blue-700">
                      Technosphere ({selectedActivity.exchanges.technosphere.length})
                    </h3>
                    <div className="space-y-2">
                      {selectedActivity.exchanges.technosphere.map((ex, idx) => (
                        <div key={idx} className="bg-blue-50 border border-blue-200 rounded p-3">
                          <p className="font-medium">{ex.name}</p>
                          <p className="text-sm text-gray-600">
                            Amount: {ex.amount} {ex.unit}
                          </p>
                          {ex.location && (
                            <p className="text-xs text-gray-500">Location: {ex.location}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Biosphere Exchanges */}
                {selectedActivity.exchanges.biosphere.length > 0 && (
                  <div>
                    <h3 className="text-lg font-semibold mb-3 text-amber-700">
                      Biosphere ({selectedActivity.exchanges.biosphere.length})
                    </h3>
                    <div className="space-y-2">
                      {selectedActivity.exchanges.biosphere.map((ex, idx) => (
                        <div key={idx} className="bg-amber-50 border border-amber-200 rounded p-3">
                          <p className="font-medium">{ex.name}</p>
                          <p className="text-sm text-gray-600">
                            Amount: {ex.amount} {ex.unit}
                          </p>
                          {ex.categories && (
                            <p className="text-xs text-gray-500">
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
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6">
            <p className="text-lg">Loading activity details...</p>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
