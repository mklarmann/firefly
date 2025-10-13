import { useEffect, useState } from 'react'
import { useAppStore } from './stores/appStore'
import { api } from './services/api'
import type { Activity } from './types/api'
import './index.css'

function App() {
  const { projects, currentProject, databases, fetchProjects, isLoading, error } = useAppStore()
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [activities, setActivities] = useState<Activity[]>([])
  const [search, setSearch] = useState('')
  const [loadingActivities, setLoadingActivities] = useState(false)

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  useEffect(() => {
    if (selectedDatabase) {
      loadActivities()
    }
  }, [selectedDatabase, search])

  const loadActivities = async () => {
    if (!selectedDatabase) return

    setLoadingActivities(true)
    try {
      const result = await api.getActivities(selectedDatabase, 0, 50, search || undefined)
      setActivities(result.activities)
    } catch (err) {
      console.error('Failed to load activities:', err)
    } finally {
      setLoadingActivities(false)
    }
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
              <div
                key={project.name}
                className={`border rounded-lg p-4 ${
                  project.current
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                data-testid="project-item"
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
                  {project.current && (
                    <span className="text-xs bg-blue-500 text-white px-2 py-1 rounded">
                      Current
                    </span>
                  )}
                </div>
              </div>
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
                          className="hover:bg-gray-50"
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
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  )
}

export default App
