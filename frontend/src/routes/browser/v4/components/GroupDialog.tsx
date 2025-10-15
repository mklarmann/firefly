import React, { useState, useEffect } from 'react'
import { Package, Loader2, Plus } from 'lucide-react'
import { api } from '@/services/api'
import { useAppStore } from '@/stores/appStore'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Activity } from '@/types/api'

interface ComponentActivity {
  database: string
  code: string
  name: string
  amount: number
}

interface GroupDialogProps {
  isOpen: boolean
  onClose: () => void
  selectedActivities: Activity[]
  onGroupCreated: (groupActivity: Activity & { _components?: ComponentActivity[] }) => void
}

export const GroupDialog: React.FC<GroupDialogProps> = ({
  isOpen,
  onClose,
  selectedActivities,
  onGroupCreated,
}) => {
  const { databases, fetchDatabases } = useAppStore()
  const [activityName, setActivityName] = useState('')
  const [targetDatabase, setTargetDatabase] = useState('')
  const [location, setLocation] = useState('GLO')
  const [unit, setUnit] = useState('unit')
  const [isCreating, setIsCreating] = useState(false)
  const [showCreateDb, setShowCreateDb] = useState(false)
  const [newDbName, setNewDbName] = useState('')

  // Filter out read-only databases (biosphere and ecoinvent)
  const userDatabases = databases.filter(
    (db) =>
      !db.name.toLowerCase().includes('biosphere') &&
      !db.name.toLowerCase().includes('ecoinvent')
  )

  useEffect(() => {
    if (isOpen && userDatabases.length > 0 && !targetDatabase) {
      setTargetDatabase(userDatabases[0].name)
    }
  }, [isOpen, userDatabases, targetDatabase])

  const handleCreateGroup = async () => {
    if (!activityName.trim()) {
      alert('Please enter an activity name')
      return
    }

    const dbName = newDbName.trim() || targetDatabase
    if (!dbName) {
      alert('Please select or create a database')
      return
    }

    setIsCreating(true)
    try {
      // Create new database if needed
      if (newDbName.trim() && !databases.find((db) => db.name === newDbName.trim())) {
        await api.createDatabase(newDbName.trim())
      }

      // Prepare components with initial amounts
      const components = selectedActivities.map((a) => ({
        database: a.database,
        code: a.code,
        name: a.name,
        amount: 1.0, // Default amount
      }))

      // Call backend API to create grouped activity
      const result = await api.createGroupedActivity(
        dbName,
        activityName,
        location,
        unit,
        components
      )

      console.log('Grouped activity created:', result)

      // Create the activity object to return to parent
      const groupActivity: Activity & { _components: ComponentActivity[] } = {
        key: [result.database, result.code],
        name: activityName,
        database: result.database,
        code: result.code,
        location: location,
        unit: unit,
        // Store the component activities in a special field
        _components: components,
      }

      onGroupCreated(groupActivity)

      // Refresh database list to update activity counts
      await fetchDatabases()

      // Reset form
      setActivityName('')
      setLocation('GLO')
      setUnit('unit')
      setNewDbName('')
      setShowCreateDb(false)
      onClose()

      alert(`Successfully created grouped activity: ${activityName}`)
    } catch (error) {
      console.error('Failed to create grouped activity:', error)
      alert(`Failed to create grouped activity: ${error}`)
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Create Grouped Activity</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-y-auto">
          {/* Selected Activities Summary */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
              <Package className="w-4 h-4" />
              Selected Activities ({selectedActivities.length})
            </h3>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {selectedActivities.map((activity, idx) => (
                <div key={idx} className="text-sm text-blue-800 flex items-start gap-2">
                  <span className="text-blue-400">•</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{activity.name}</div>
                    <div className="text-xs text-blue-600">
                      {activity.database} | {activity.location} | {activity.unit}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* New Activity Details */}
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                New Activity Name *
              </label>
              <input
                type="text"
                value={activityName}
                onChange={(e) => setActivityName(e.target.value)}
                placeholder="e.g., My Custom Process"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., GLO, US, EU"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Unit
                </label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="e.g., kilogram, unit"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
            </div>

            {/* Database Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Target Database *
              </label>

              {!showCreateDb ? (
                <div className="space-y-2">
                  <select
                    value={targetDatabase}
                    onChange={(e) => setTargetDatabase(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  >
                    <option value="">Select existing database...</option>
                    {userDatabases.map((db) => (
                      <option key={db.name} value={db.name}>
                        {db.name} ({db.num_activities} activities)
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => setShowCreateDb(true)}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-green-500 hover:text-green-700 transition"
                  >
                    <Plus className="w-4 h-4" />
                    Create New Database
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={newDbName}
                    onChange={(e) => setNewDbName(e.target.value)}
                    placeholder="Enter new database name..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                  <button
                    onClick={() => {
                      setShowCreateDb(false)
                      setNewDbName('')
                    }}
                    className="text-sm text-gray-600 hover:text-gray-800"
                  >
                    ← Back to existing databases
                  </button>
                </div>
              )}

              <p className="text-xs text-amber-600 mt-1 flex items-start gap-1">
                <span>⚠️</span>
                <span>
                  Biosphere and ecoinvent databases are read-only and excluded from this
                  list.
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t">
          <p className="text-xs text-gray-500">
            💡 This will create a new modular activity composed of the selected
            activities
          </p>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
              disabled={isCreating}
            >
              Cancel
            </button>
            <button
              onClick={handleCreateGroup}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition"
              disabled={isCreating}
            >
              {isCreating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Package className="w-4 h-4" />
                  Create Group
                </>
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
