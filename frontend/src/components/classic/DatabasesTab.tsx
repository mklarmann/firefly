import React from 'react'
import type { Database, Activity, Project } from '../../types/api'

interface DatabasesTabProps {
  currentProject: Project | null
  databases: Database[]
  selectedDatabase: string
  onDatabaseSelect: (dbName: string) => void
  onCreateDatabase: () => void
  draggedActivity: Activity | null
  dropTargetDatabase: string | null
  onDragOver: (dbName: string) => (e: React.DragEvent) => void
  onDragLeave: () => void
  onDrop: (dbName: string) => (e: React.DragEvent) => void
}

export const DatabasesTab: React.FC<DatabasesTabProps> = ({
  currentProject,
  databases,
  selectedDatabase,
  onDatabaseSelect,
  onCreateDatabase,
  draggedActivity,
  dropTargetDatabase,
  onDragOver,
  onDragLeave,
  onDrop,
}) => {
  if (!currentProject) {
    return (
      <div className="p-4">
        <div className="text-center py-12 text-gray-500">
          <div className="text-4xl mb-4">📁</div>
          <p className="text-sm mb-2">No project selected</p>
          <p className="text-xs text-gray-400">Switch to the Projects tab to select a project</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
          Databases in {currentProject.name} ({databases.length})
        </h2>
        <button
          onClick={onCreateDatabase}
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
              onClick={() => onDatabaseSelect(db.name)}
              onDragOver={onDragOver(db.name)}
              onDragLeave={onDragLeave}
              onDrop={onDrop(db.name)}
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
    </div>
  )
}
