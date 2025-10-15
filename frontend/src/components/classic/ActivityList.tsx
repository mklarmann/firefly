import React from 'react'
import type { Activity } from '../../types/api'

interface ActivityListProps {
  selectedDatabase: string
  allActivities: Activity[]
  paginatedActivities: Activity[]
  filteredActivities: Activity[]
  search: string
  onSearchChange: (search: string) => void
  loadingActivities: boolean
  selectedActivity: Activity | null
  draggedActivity: Activity | null
  dropTargetActivity: Activity | null
  onActivityClick: (activity: Activity) => void
  onCreateActivity: () => void
  onDragStart: (activity: Activity) => (e: React.DragEvent) => void
  onDragEnd: () => void
  onActivityDragOver: (activity: Activity) => (e: React.DragEvent) => void
  onDragLeave: () => void
  onActivityDrop: (activity: Activity) => (e: React.DragEvent) => void
  currentPage: number
  totalPages: number
  itemsPerPage: number
  onPageChange: (page: number) => void
}

export const ActivityList: React.FC<ActivityListProps> = ({
  selectedDatabase,
  allActivities,
  paginatedActivities,
  filteredActivities,
  search,
  onSearchChange,
  loadingActivities,
  selectedActivity,
  draggedActivity,
  dropTargetActivity,
  onActivityClick,
  onCreateActivity,
  onDragStart,
  onDragEnd,
  onActivityDragOver,
  onDragLeave,
  onActivityDrop,
  currentPage,
  totalPages,
  itemsPerPage,
  onPageChange,
}) => {
  const totalActivities = filteredActivities.length

  return (
    <div className="flex-1 flex flex-col border-r bg-white overflow-hidden">
      {/* Search Bar */}
      <div className="border-b p-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-gray-700">Activities in {selectedDatabase}</h3>
          <button
            onClick={onCreateActivity}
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
          onChange={(e) => onSearchChange(e.target.value)}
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
                onClick={() => onActivityClick(activity)}
                draggable
                onDragStart={onDragStart(activity)}
                onDragEnd={onDragEnd}
                onDragOver={onActivityDragOver(activity)}
                onDragLeave={onDragLeave}
                onDrop={onActivityDrop(activity)}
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
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="px-2 py-1 text-xs border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
              data-testid="pagination-prev"
            >
              ← Prev
            </button>
            <button
              onClick={() => onPageChange(currentPage + 1)}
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
  )
}
