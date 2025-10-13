import { useEffect, useState, useMemo } from 'react'
import { useAppStore } from './stores/appStore'
import { api } from './services/api'
import type { Activity, ActivityDetail } from './types/api'
import Fuse from 'fuse.js'
import './index.css'

type TabType = 'projects' | 'databases' | 'lca-setup' | 'parameters'

function App() {
  const { projects, currentProject, databases, fetchProjects, switchProject, isLoading, error } = useAppStore()
  const [activeTab, setActiveTab] = useState<TabType>('projects')
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [allActivities, setAllActivities] = useState<Activity[]>([])
  const [search, setSearch] = useState('')
  const [loadingActivities, setLoadingActivities] = useState(false)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 50

  // Activity detail state (for right panel)
  const [selectedActivity, setSelectedActivity] = useState<ActivityDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [pinnedActivity, setPinnedActivity] = useState<ActivityDetail | null>(null)

  // UI state for modals
  const [showCreateDatabaseModal, setShowCreateDatabaseModal] = useState(false)
  const [showCopyActivityModal, setShowCopyActivityModal] = useState(false)
  const [showCreateActivityModal, setShowCreateActivityModal] = useState(false)
  const [newDatabaseName, setNewDatabaseName] = useState('')
  const [copyTargetDatabase, setCopyTargetDatabase] = useState('')
  const [copyNewCode, setCopyNewCode] = useState('')
  const [copyNewName, setCopyNewName] = useState('')
  const [isCreatingDatabase, setIsCreatingDatabase] = useState(false)
  const [isCopyingActivity, setIsCopyingActivity] = useState(false)

  // Create activity form state
  const [newActivityDatabase, setNewActivityDatabase] = useState('')
  const [newActivityCode, setNewActivityCode] = useState('')
  const [newActivityName, setNewActivityName] = useState('')
  const [newActivityUnit, setNewActivityUnit] = useState('kilogram')
  const [newActivityLocation, setNewActivityLocation] = useState('GLO')
  const [isCreatingActivity, setIsCreatingActivity] = useState(false)

  // Drag and drop state
  const [draggedActivity, setDraggedActivity] = useState<Activity | null>(null)
  const [dropTargetDatabase, setDropTargetDatabase] = useState<string | null>(null)
  const [dropTargetActivity, setDropTargetActivity] = useState<Activity | null>(null)

  const handleProjectSwitch = async (projectName: string) => {
    if (projectName === currentProject?.name) return
    await switchProject(projectName)
    setSelectedDatabase('')
    setAllActivities([])
    setCurrentPage(1)
    setSearch('')
    setSelectedActivity(null)
  }

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  useEffect(() => {
    if (selectedDatabase) {
      loadAllActivities()
    } else {
      setSelectedActivity(null)
    }
  }, [selectedDatabase])

  const loadAllActivities = async () => {
    if (!selectedDatabase) return

    setLoadingActivities(true)
    try {
      const result = await api.getActivities(selectedDatabase, 0, 10000)
      setAllActivities(result.activities)
      setCurrentPage(1)
      setSearch('')
    } catch (err) {
      console.error('Failed to load activities:', err)
    } finally {
      setLoadingActivities(false)
    }
  }

  // Configure Fuse.js for fuzzy search
  const fuse = useMemo(() => {
    if (allActivities.length === 0) return null

    return new Fuse(allActivities, {
      keys: ['name', 'code', 'location'],
      threshold: 0.4,
      distance: 100,
      minMatchCharLength: 2,
      includeScore: true,
      ignoreLocation: true,
    })
  }, [allActivities])

  // Apply fuzzy search and pagination
  const filteredActivities = useMemo(() => {
    if (!search.trim()) {
      return allActivities
    }

    if (!fuse) return []

    const results = fuse.search(search)
    return results.map(result => result.item)
  }, [allActivities, search, fuse])

  const totalActivities = filteredActivities.length
  const totalPages = Math.ceil(totalActivities / itemsPerPage)

  // Get current page of activities
  const paginatedActivities = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage
    const endIndex = startIndex + itemsPerPage
    return filteredActivities.slice(startIndex, endIndex)
  }, [filteredActivities, currentPage, itemsPerPage])

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage)
    }
  }

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1)
  }, [search])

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

  const handleCreateDatabase = async () => {
    if (!newDatabaseName.trim()) {
      alert('Please enter a database name')
      return
    }

    setIsCreatingDatabase(true)
    try {
      await api.createDatabase(newDatabaseName)
      alert(`Database "${newDatabaseName}" created successfully!`)
      setNewDatabaseName('')
      setShowCreateDatabaseModal(false)
      // Refresh databases
      await fetchProjects()
    } catch (err: any) {
      alert(`Failed to create database: ${err.response?.data?.detail || err.message}`)
    } finally {
      setIsCreatingDatabase(false)
    }
  }

  const handleCopyActivity = async () => {
    if (!selectedActivity) return
    if (!copyTargetDatabase) {
      alert('Please select a target database')
      return
    }

    setIsCopyingActivity(true)
    try {
      await api.copyActivity(
        selectedActivity.database,
        selectedActivity.code,
        copyTargetDatabase,
        copyNewCode || undefined,
        copyNewName || undefined
      )
      alert('Activity copied successfully!')
      setCopyTargetDatabase('')
      setCopyNewCode('')
      setCopyNewName('')
      setShowCopyActivityModal(false)
    } catch (err: any) {
      alert(`Failed to copy activity: ${err.response?.data?.detail || err.message}`)
    } finally {
      setIsCopyingActivity(false)
    }
  }

  // Drag and drop handlers
  const handleDragStart = (activity: Activity) => (e: React.DragEvent) => {
    setDraggedActivity(activity)
    e.dataTransfer.effectAllowed = 'copy'
    e.dataTransfer.setData('text/plain', JSON.stringify(activity))
  }

  const handleDragEnd = () => {
    setDraggedActivity(null)
    setDropTargetDatabase(null)
  }

  const handleDragOver = (dbName: string) => (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    setDropTargetDatabase(dbName)
  }

  const handleDragLeave = () => {
    setDropTargetDatabase(null)
    setDropTargetActivity(null)
  }

  const handleDrop = (targetDbName: string) => async (e: React.DragEvent) => {
    e.preventDefault()
    setDropTargetDatabase(null)

    if (!draggedActivity) return

    // Don't copy to the same database
    if (draggedActivity.database === targetDbName) {
      alert('Cannot copy activity to the same database')
      return
    }

    try {
      await api.copyActivity(
        draggedActivity.database,
        draggedActivity.code,
        targetDbName
      )
      alert(`Activity "${draggedActivity.name}" copied to ${targetDbName}`)
      // Refresh activities if we're viewing the target database
      if (selectedDatabase === targetDbName) {
        await loadAllActivities()
      }
    } catch (err: any) {
      alert(`Failed to copy activity: ${err.response?.data?.detail || err.message}`)
    } finally {
      setDraggedActivity(null)
    }
  }

  // Activity-to-activity drag and drop handlers
  const handleActivityDragOver = (activity: Activity) => (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'copy'
    setDropTargetActivity(activity)
  }

  const handleActivityDrop = (targetActivity: Activity) => async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDropTargetActivity(null)

    if (!draggedActivity) return

    // Don't add activity to itself
    if (draggedActivity.code === targetActivity.code && draggedActivity.database === targetActivity.database) {
      alert('Cannot add activity to itself')
      return
    }

    // Determine exchange type based on source database
    const exchangeType = draggedActivity.database.toLowerCase().includes('biosphere') ? 'biosphere' : 'technosphere'
    const flowType = exchangeType === 'biosphere' ? 'biosphere flow' : 'sub-activity'

    try {
      await api.addExchange(
        targetActivity.database,
        targetActivity.code,
        draggedActivity.database,
        draggedActivity.code,
        1.0,
        exchangeType
      )
      alert(`Added "${draggedActivity.name}" as ${flowType} to "${targetActivity.name}"`)

      // Refresh the selected activity detail if it's the target
      if (selectedActivity && selectedActivity.code === targetActivity.code && selectedActivity.database === targetActivity.database) {
        const detail = await api.getActivity(targetActivity.database, targetActivity.code)
        setSelectedActivity(detail)
      }

      // Also refresh pinned activity if it's the target
      if (pinnedActivity && pinnedActivity.code === targetActivity.code && pinnedActivity.database === targetActivity.database) {
        const detail = await api.getActivity(targetActivity.database, targetActivity.code)
        setPinnedActivity(detail)
      }
    } catch (err: any) {
      alert(`Failed to add exchange: ${err.response?.data?.detail || err.message}`)
    } finally {
      setDraggedActivity(null)
    }
  }

  // Auto-generate code from name
  const generateActivityCode = (name: string): string => {
    // Convert to lowercase, replace spaces and special chars with underscores
    const baseCode = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') // Remove leading/trailing underscores
      .substring(0, 50) // Limit length

    // Add timestamp suffix for uniqueness
    const timestamp = Date.now().toString().slice(-6)
    return `${baseCode}_${timestamp}`
  }

  const handleCreateActivity = async () => {
    if (!newActivityName.trim()) {
      alert('Please enter an activity name')
      return
    }

    if (!newActivityDatabase) {
      alert('Please select a database')
      return
    }

    setIsCreatingActivity(true)
    try {
      // Auto-generate code if not provided
      const activityCode = newActivityCode.trim() || generateActivityCode(newActivityName)

      await api.createActivity(
        newActivityDatabase,
        activityCode,
        newActivityName,
        newActivityUnit,
        newActivityLocation
      )
      alert(`Activity "${newActivityName}" created successfully!`)
      setNewActivityCode('')
      setNewActivityName('')
      setNewActivityUnit('kilogram')
      setNewActivityLocation('GLO')
      setShowCreateActivityModal(false)

      // Refresh activities if we're viewing the database
      if (selectedDatabase === newActivityDatabase) {
        await loadAllActivities()
      }
    } catch (err: any) {
      alert(`Failed to create activity: ${err.response?.data?.detail || err.message}`)
    } finally {
      setIsCreatingActivity(false)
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

  const tabs = [
    { id: 'projects' as TabType, label: 'Projects', icon: '📁' },
    { id: 'databases' as TabType, label: 'Databases', icon: '🗄️' },
    { id: 'lca-setup' as TabType, label: 'LCA Setup', icon: '⚙️' },
    { id: 'parameters' as TabType, label: 'Parameters', icon: '🔢' },
  ]

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b flex-shrink-0">
        <div className="px-6 py-4">
          <h1 className="text-2xl font-bold text-gray-900">Web Activity Browser</h1>
          {currentProject && (
            <p className="text-sm text-gray-600 mt-1">
              Current Project: <span className="font-medium">{currentProject.name}</span>
            </p>
          )}
        </div>
      </header>

      {/* Drag Instruction Banner */}
      {draggedActivity && (
        <div className="bg-blue-600 text-white px-6 py-3 text-sm flex items-center justify-center gap-2 shadow-lg">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
          </svg>
          <span>
            Dragging: <strong>{draggedActivity.name}</strong> from {draggedActivity.database} —
            Drop on a <strong>database</strong> to copy OR drop on another <strong>activity</strong> to add as sub-activity (exchange)
          </span>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar with Tabs */}
        <aside className="w-80 bg-white border-r flex flex-col overflow-hidden">
          {/* Tab Navigation */}
          <div className="border-b bg-gray-50">
            <nav className="flex flex-col">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-3 text-left text-sm font-medium border-b transition ${
                    activeTab === tab.id
                      ? 'bg-white text-blue-600 border-l-4 border-l-blue-600'
                      : 'text-gray-700 hover:bg-gray-100 border-l-4 border-l-transparent'
                  }`}
                >
                  <span className="mr-2">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'projects' && (
              <div className="p-4">
                <h2 className="text-sm font-semibold mb-3 text-gray-700 uppercase tracking-wide">
                  All Projects ({projects.length})
                </h2>
                <div className="space-y-2">
                  {projects.map((project) => (
                    <button
                      key={project.name}
                      onClick={() => handleProjectSwitch(project.name)}
                      className={`w-full border rounded-lg p-3 text-left transition ${
                        project.current
                          ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                          : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50 cursor-pointer'
                      }`}
                      data-testid="project-item"
                      disabled={project.current}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <h3 className="font-medium text-sm" data-testid="project-name">
                          {project.name}
                        </h3>
                        {project.current && (
                          <span className="text-xs bg-blue-500 text-white px-2 py-0.5 rounded">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-600">
                        {project.num_databases} database{project.num_databases !== 1 ? 's' : ''}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'databases' && (
              <div className="p-4">
                {currentProject ? (
                  <>
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                        Databases in {currentProject.name} ({databases.length})
                      </h2>
                      <button
                        onClick={() => setShowCreateDatabaseModal(true)}
                        className="px-3 py-1 bg-green-500 hover:bg-green-600 text-white text-xs rounded-lg transition"
                        title="Create new database"
                      >
                        + New
                      </button>
                    </div>
                    {databases.length > 0 ? (
                      <div className="space-y-2">
                        {databases.map((db) => (
                          <button
                            key={db.name}
                            onClick={() => setSelectedDatabase(db.name)}
                            onDragOver={handleDragOver(db.name)}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop(db.name)}
                            className={`w-full border rounded-lg p-3 text-left transition ${
                              selectedDatabase === db.name
                                ? 'border-green-500 bg-green-50 ring-2 ring-green-200'
                                : 'border-gray-200 hover:border-green-300 hover:bg-green-50'
                            } ${
                              dropTargetDatabase === db.name && draggedActivity
                                ? 'border-blue-500 bg-blue-100 ring-4 ring-blue-300 scale-105 shadow-lg'
                                : ''
                            }`}
                            data-testid="database-row"
                          >
                            <h3 className="font-medium text-sm mb-1 flex items-center justify-between" data-testid="database-name">
                              <span>{db.name}</span>
                              {dropTargetDatabase === db.name && draggedActivity && (
                                <span className="text-blue-600 text-xs">Drop here</span>
                              )}
                            </h3>
                            <p className="text-xs text-gray-600" data-testid="database-activity-count">
                              {db.num_activities} activities
                            </p>
                            <p className="text-xs text-gray-500">
                              {db.backend}
                            </p>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-12 text-gray-500">
                        <div className="text-4xl mb-4">🗄️</div>
                        <p className="text-sm">No databases found in this project</p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    <div className="text-4xl mb-4">📁</div>
                    <p className="text-sm mb-2">No project selected</p>
                    <p className="text-xs text-gray-400">Switch to the Projects tab to select a project</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'lca-setup' && (
              <div className="p-4">
                <div className="text-center py-12 text-gray-500">
                  <div className="text-4xl mb-4">⚙️</div>
                  <h3 className="text-lg font-medium mb-2">LCA Setup</h3>
                  <p className="text-sm">
                    Configure calculation setups, methods, and impact categories
                  </p>
                  <div className="mt-6 text-left space-y-2">
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                      <div className="font-medium text-sm mb-1">Calculation Setups</div>
                      <div className="text-xs text-gray-600">Create and manage LCA calculation setups</div>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                      <div className="font-medium text-sm mb-1">Impact Categories</div>
                      <div className="text-xs text-gray-600">Configure LCIA methods and categories</div>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                      <div className="font-medium text-sm mb-1">Functional Units</div>
                      <div className="text-xs text-gray-600">Define reference flows and units</div>
                    </div>
                  </div>
                  <div className="mt-6">
                    <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">Coming in Phase 3</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'parameters' && (
              <div className="p-4">
                <div className="text-center py-12 text-gray-500">
                  <div className="text-4xl mb-4">🔢</div>
                  <h3 className="text-lg font-medium mb-2">Parameters</h3>
                  <p className="text-sm">
                    Manage project, database, and activity parameters
                  </p>
                  <div className="mt-6 text-left space-y-2">
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                      <div className="font-medium text-sm mb-1">Project Parameters</div>
                      <div className="text-xs text-gray-600">Global parameters shared across the project</div>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                      <div className="font-medium text-sm mb-1">Database Parameters</div>
                      <div className="text-xs text-gray-600">Parameters specific to database groups</div>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                      <div className="font-medium text-sm mb-1">Activity Parameters</div>
                      <div className="text-xs text-gray-600">Individual activity-level parameters</div>
                    </div>
                  </div>
                  <div className="mt-6">
                    <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">Coming in Phase 3</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content Area - Split View */}
        <main className="flex-1 flex overflow-hidden">
          {!selectedDatabase ? (
            <div className="flex-1 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 7v10c0 2 1 3 3 3h10c2 0 3-1 3-3V7c0-2-1-3-3-3H7C5 4 4 5 4 7z M8 2v4 M16 2v4 M4 10h16" />
                </svg>
                <p className="text-lg">Select a database to view activities</p>
                <p className="text-sm text-gray-400 mt-2">Use the Databases tab to select a database</p>
              </div>
            </div>
          ) : (
            <>
              {/* Activities List - Left Side */}
              <div className="flex-1 flex flex-col border-r bg-white overflow-hidden">
                {/* Search Bar */}
                <div className="border-b p-4 flex-shrink-0">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-gray-700">Activities in {selectedDatabase}</h3>
                    <button
                      onClick={() => {
                        setNewActivityDatabase(selectedDatabase)
                        setShowCreateActivityModal(true)
                      }}
                      className="px-3 py-1 bg-green-500 hover:bg-green-600 text-white text-xs rounded-lg transition"
                      title="Create new activity"
                    >
                      + New Activity
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Search activities..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    data-testid="activities-search-input"
                  />
                  <div className="text-xs text-gray-500 mt-2">
                    {search ? (
                      <>Found {filteredActivities.length} of {allActivities.length} activities</>
                    ) : (
                      <>{allActivities.length} activities total</>
                    )}
                  </div>
                </div>

                {/* Activities List */}
                <div className="flex-1 overflow-y-auto" data-testid="activities-table">
                  {loadingActivities ? (
                    <div className="flex items-center justify-center h-full" data-testid="activities-loading">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
                        <p className="text-gray-600">Loading activities...</p>
                      </div>
                    </div>
                  ) : paginatedActivities.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-gray-500">
                      <div className="text-center">
                        <p>{search ? 'No activities match your search' : 'No activities found'}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-200">
                      {paginatedActivities.map((activity) => (
                        <button
                          key={`${activity.key[0]}-${activity.key[1]}`}
                          onClick={() => handleActivityClick(activity)}
                          draggable
                          onDragStart={handleDragStart(activity)}
                          onDragEnd={handleDragEnd}
                          onDragOver={handleActivityDragOver(activity)}
                          onDragLeave={handleDragLeave}
                          onDrop={handleActivityDrop(activity)}
                          className={`w-full p-4 text-left hover:bg-blue-50 transition cursor-move ${
                            selectedActivity?.code === activity.code && selectedActivity?.database === activity.database
                              ? 'bg-blue-100 border-l-4 border-l-blue-500'
                              : ''
                          } ${
                            draggedActivity?.code === activity.code && draggedActivity?.database === activity.database
                              ? 'opacity-50'
                              : ''
                          } ${
                            dropTargetActivity?.code === activity.code && dropTargetActivity?.database === activity.database && draggedActivity
                              ? 'bg-purple-100 border-2 border-purple-500 ring-2 ring-purple-300'
                              : ''
                          }`}
                          data-testid="activity-row"
                        >
                          <div className="font-medium text-sm mb-1 flex items-center justify-between" data-testid="activity-name">
                            <div className="flex items-center">
                              <span className="mr-2">⋮⋮</span>
                              {activity.name}
                            </div>
                            {dropTargetActivity?.code === activity.code && dropTargetActivity?.database === activity.database && draggedActivity && (
                              <span className="text-purple-600 text-xs font-bold">+ Add as sub-activity</span>
                            )}
                          </div>
                          <div className="text-xs text-gray-600 space-y-0.5">
                            <div>Code: {activity.code}</div>
                            <div className="flex items-center gap-4">
                              <span>📍 {activity.location}</span>
                              <span>📦 {activity.unit}</span>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Pagination */}
                {totalActivities > itemsPerPage && !loadingActivities && (
                  <div className="border-t p-3 flex items-center justify-between bg-gray-50 flex-shrink-0">
                    <div className="text-xs text-gray-600">
                      Page {currentPage} of {totalPages}
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="px-2 py-1 text-xs border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                        data-testid="pagination-prev"
                      >
                        ← Prev
                      </button>
                      <button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="px-2 py-1 text-xs border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                        data-testid="pagination-next"
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Activity Details - Right Side */}
              <div
                className="w-2/3 flex flex-col overflow-hidden bg-gray-50 relative"
                onDragOver={pinnedActivity && draggedActivity ? (e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setDropTargetActivity({
                    key: pinnedActivity.key,
                    name: pinnedActivity.name,
                    code: pinnedActivity.code,
                    database: pinnedActivity.database,
                    unit: pinnedActivity.unit,
                    location: pinnedActivity.location
                  })
                } : undefined}
                onDragLeave={pinnedActivity ? handleDragLeave : undefined}
                onDrop={pinnedActivity ? handleActivityDrop({
                  key: pinnedActivity.key,
                  name: pinnedActivity.name,
                  code: pinnedActivity.code,
                  database: pinnedActivity.database,
                  unit: pinnedActivity.unit,
                  location: pinnedActivity.location
                }) : undefined}
              >
                {/* Drag overlay for pinned activity */}
                {pinnedActivity && draggedActivity && dropTargetActivity?.code === pinnedActivity.code && (
                  <div className="absolute inset-0 bg-purple-500 bg-opacity-20 border-4 border-purple-500 border-dashed z-10 flex items-center justify-center pointer-events-none">
                    <div className="bg-purple-600 text-white px-6 py-4 rounded-lg shadow-2xl text-center">
                      <div className="text-3xl mb-2">📌 ⬇️</div>
                      <div className="font-bold text-lg">Drop here to add to</div>
                      <div className="text-sm mt-1">{pinnedActivity.name}</div>
                    </div>
                  </div>
                )}

                {loadingDetail ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
                      <p className="text-gray-600">Loading activity details...</p>
                    </div>
                  </div>
                ) : (pinnedActivity || selectedActivity) ? (
                  <div className="flex-1 overflow-y-auto">
                    {(() => {
                      const displayActivity = pinnedActivity || selectedActivity
                      const isPinned = !!pinnedActivity
                      return (
                        <div className="bg-white m-4 rounded-lg shadow">
                          {/* Header */}
                          <div className={`border-b px-6 py-4 ${isPinned ? 'bg-gradient-to-r from-purple-50 to-white' : 'bg-gradient-to-r from-blue-50 to-white'}`}>
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <h2 className="text-xl font-bold text-gray-900">{displayActivity!.name}</h2>
                                  {isPinned && (
                                    <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs font-semibold rounded flex items-center gap-1">
                                      📌 PINNED
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
                                  <span>📍 {displayActivity!.location}</span>
                                  <span>📦 {displayActivity!.unit}</span>
                                  <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                                    {displayActivity!.database}
                                  </span>
                                </div>
                                {isPinned && (
                                  <div className="mt-2 text-xs text-purple-600 bg-purple-50 px-3 py-1 rounded inline-block">
                                    💡 Browse other databases and drag flows here to add them
                                  </div>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => {
                                    if (isPinned) {
                                      setPinnedActivity(null)
                                    } else {
                                      setPinnedActivity(displayActivity!)
                                    }
                                  }}
                                  className={`px-4 py-2 text-white text-sm rounded-lg transition flex items-center gap-2 ${
                                    isPinned
                                      ? 'bg-purple-500 hover:bg-purple-600'
                                      : 'bg-gray-500 hover:bg-gray-600'
                                  }`}
                                  title={isPinned ? "Unpin this activity" : "Pin this activity to add flows from other databases"}
                                >
                                  <span>{isPinned ? '📍' : '📌'}</span>
                                  {isPinned ? 'Unpin' : 'Pin'}
                                </button>
                                <button
                                  onClick={() => setShowCopyActivityModal(true)}
                                  className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white text-sm rounded-lg transition flex items-center gap-2"
                                  title="Copy this activity to another database"
                                >
                                  <span>📋</span>
                                  Copy
                                </button>
                              </div>
                            </div>
                          </div>

                      {/* Basic Info */}
                      <div className="px-6 py-4 border-b bg-white">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-gray-500 uppercase">Code</p>
                            <p className="font-mono text-sm">{displayActivity!.code}</p>
                          </div>
                          <div>
                            <p className="text-xs text-gray-500 uppercase">Database</p>
                            <p className="font-medium text-sm">{displayActivity!.database}</p>
                          </div>
                        </div>
                      </div>

                      {/* Exchanges Summary */}
                      <div className="px-6 py-4 border-b bg-gray-50">
                        <h3 className="text-sm font-semibold mb-3 text-gray-700">Exchanges Summary</h3>
                        <div className="grid grid-cols-3 gap-3">
                          <div className="bg-green-50 border border-green-200 rounded p-3">
                            <div className="text-green-700 font-semibold text-lg">
                              {displayActivity!.exchanges.production.length}
                            </div>
                            <div className="text-xs text-green-600">Production</div>
                          </div>
                          <div className="bg-blue-50 border border-blue-200 rounded p-3">
                            <div className="text-blue-700 font-semibold text-lg">
                              {displayActivity!.exchanges.technosphere.length}
                            </div>
                            <div className="text-xs text-blue-600">Technosphere</div>
                          </div>
                          <div className="bg-amber-50 border border-amber-200 rounded p-3">
                            <div className="text-amber-700 font-semibold text-lg">
                              {displayActivity!.exchanges.biosphere.length}
                            </div>
                            <div className="text-xs text-amber-600">Biosphere</div>
                          </div>
                        </div>
                      </div>

                      {/* Exchanges Detail */}
                      <div className="px-6 py-4 space-y-6">
                        {/* Production Exchanges */}
                        {displayActivity!.exchanges.production.length > 0 && (
                          <div>
                            <h3 className="text-sm font-semibold mb-3 text-green-700 flex items-center">
                              <span className="mr-2">🟢</span>
                              Production Exchanges ({displayActivity!.exchanges.production.length})
                            </h3>
                            <div className="space-y-2">
                              {displayActivity!.exchanges.production.map((ex, idx) => (
                                <div key={idx} className="bg-green-50 border border-green-200 rounded-lg p-3">
                                  <p className="font-medium text-sm">{ex.name}</p>
                                  <p className="text-xs text-gray-600 mt-1">
                                    Amount: <span className="font-mono">{ex.amount}</span> {ex.unit}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Technosphere Exchanges */}
                        {displayActivity!.exchanges.technosphere.length > 0 && (
                          <div>
                            <h3 className="text-sm font-semibold mb-3 text-blue-700 flex items-center">
                              <span className="mr-2">🔵</span>
                              Technosphere Exchanges ({displayActivity!.exchanges.technosphere.length})
                            </h3>
                            <div className="space-y-2">
                              {displayActivity!.exchanges.technosphere.map((ex, idx) => (
                                <div key={idx} className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                                  <p className="font-medium text-sm">{ex.name}</p>
                                  <p className="text-xs text-gray-600 mt-1">
                                    Amount: <span className="font-mono">{ex.amount}</span> {ex.unit}
                                  </p>
                                  {ex.location && (
                                    <p className="text-xs text-gray-500 mt-0.5">📍 {ex.location}</p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Biosphere Exchanges */}
                        {displayActivity!.exchanges.biosphere.length > 0 && (
                          <div>
                            <h3 className="text-sm font-semibold mb-3 text-amber-700 flex items-center">
                              <span className="mr-2">🟡</span>
                              Biosphere Exchanges ({displayActivity!.exchanges.biosphere.length})
                            </h3>
                            <div className="space-y-2">
                              {displayActivity!.exchanges.biosphere.map((ex, idx) => (
                                <div key={idx} className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                                  <p className="font-medium text-sm">{ex.name}</p>
                                  <p className="text-xs text-gray-600 mt-1">
                                    Amount: <span className="font-mono">{ex.amount}</span> {ex.unit}
                                  </p>
                                  {ex.categories && (
                                    <p className="text-xs text-gray-500 mt-0.5">
                                      🏷️ {ex.categories.join(' → ')}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-500">
                    <div className="text-center">
                      <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <p className="text-lg">Select an activity to view details</p>
                      <p className="text-sm text-gray-400 mt-2">Click any activity from the list</p>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>

      {/* Create Database Modal */}
      {showCreateDatabaseModal && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          onClick={() => setShowCreateDatabaseModal(false)}
        >
          <div
            className="bg-white rounded-lg shadow-xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-bold mb-4">Create New Database</h2>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Database Name
              </label>
              <input
                type="text"
                value={newDatabaseName}
                onChange={(e) => setNewDatabaseName(e.target.value)}
                placeholder="my_new_database"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                onKeyPress={(e) => e.key === 'Enter' && handleCreateDatabase()}
              />
              <p className="text-xs text-gray-500 mt-1">
                Use lowercase letters, numbers, and underscores
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCreateDatabaseModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                disabled={isCreatingDatabase}
              >
                Cancel
              </button>
              <button
                onClick={handleCreateDatabase}
                disabled={isCreatingDatabase || !newDatabaseName.trim()}
                className="flex-1 px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCreatingDatabase ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Copy Activity Modal */}
      {showCopyActivityModal && selectedActivity && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          onClick={() => setShowCopyActivityModal(false)}
        >
          <div
            className="bg-white rounded-lg shadow-xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-bold mb-4">Copy Activity</h2>

            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
              <p className="text-sm font-medium">Source Activity:</p>
              <p className="text-sm text-gray-600">{selectedActivity.name}</p>
              <p className="text-xs text-gray-500 mt-1">
                From: {selectedActivity.database}
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Target Database *
                </label>
                <select
                  value={copyTargetDatabase}
                  onChange={(e) => setCopyTargetDatabase(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select database...</option>
                  {databases.map((db) => (
                    <option key={db.name} value={db.name}>
                      {db.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  New Code (optional)
                </label>
                <input
                  type="text"
                  value={copyNewCode}
                  onChange={(e) => setCopyNewCode(e.target.value)}
                  placeholder="Leave empty to use original code"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Current code: {selectedActivity.code}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  New Name (optional)
                </label>
                <input
                  type="text"
                  value={copyNewName}
                  onChange={(e) => setCopyNewName(e.target.value)}
                  placeholder="Leave empty to use original name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowCopyActivityModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                disabled={isCopyingActivity}
              >
                Cancel
              </button>
              <button
                onClick={handleCopyActivity}
                disabled={isCopyingActivity || !copyTargetDatabase}
                className="flex-1 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCopyingActivity ? 'Copying...' : 'Copy Activity'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Activity Modal */}
      {showCreateActivityModal && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          onClick={() => setShowCreateActivityModal(false)}
        >
          <div
            className="bg-white rounded-lg shadow-xl max-w-lg w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xl font-bold mb-4">Create New Activity</h2>

            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded">
              <p className="text-sm font-medium">Target Database:</p>
              <p className="text-sm text-gray-600">{newActivityDatabase}</p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Activity Name *
                </label>
                <input
                  type="text"
                  value={newActivityName}
                  onChange={(e) => setNewActivityName(e.target.value)}
                  placeholder="e.g., Solar Panel Assembly"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  autoFocus
                />
                <p className="text-xs text-gray-500 mt-1">
                  A unique code will be generated automatically from this name
                </p>
              </div>

              <details className="group">
                <summary className="cursor-pointer text-sm font-medium text-gray-600 hover:text-gray-800 flex items-center gap-2">
                  <span>⚙️ Advanced Options</span>
                  <span className="text-xs text-gray-400">(optional)</span>
                </summary>
                <div className="mt-3 p-3 bg-gray-50 rounded-lg border border-gray-200 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Custom Code
                    </label>
                    <input
                      type="text"
                      value={newActivityCode}
                      onChange={(e) => setNewActivityCode(e.target.value)}
                      placeholder="Leave empty for auto-generated code"
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      Only set this if you need a specific code
                    </p>
                  </div>
                </div>
              </details>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Unit
                  </label>
                  <select
                    value={newActivityUnit}
                    onChange={(e) => setNewActivityUnit(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="kilogram">kilogram</option>
                    <option value="cubic meter">cubic meter</option>
                    <option value="square meter">square meter</option>
                    <option value="meter">meter</option>
                    <option value="kilometer">kilometer</option>
                    <option value="hour">hour</option>
                    <option value="unit">unit</option>
                    <option value="megajoule">megajoule</option>
                    <option value="kilowatt hour">kilowatt hour</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Location
                  </label>
                  <input
                    type="text"
                    value={newActivityLocation}
                    onChange={(e) => setNewActivityLocation(e.target.value)}
                    placeholder="e.g., GLO, US, EU"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-xs text-blue-700">
                  💡 <strong>Tip:</strong> After creating this activity, you can drag and drop other activities onto it to add them as sub-activities (exchanges).
                </p>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowCreateActivityModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                disabled={isCreatingActivity}
              >
                Cancel
              </button>
              <button
                onClick={handleCreateActivity}
                disabled={isCreatingActivity || !newActivityName.trim()}
                className="flex-1 px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCreatingActivity ? 'Creating...' : 'Create Activity'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
