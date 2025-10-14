import React, { useState, useEffect, useCallback } from 'react'
import { Search, X, Loader2 } from 'lucide-react'
import { api } from '@/services/api'
import { useAppStore } from '@/stores/appStore'
import type { Activity } from '@/types/api'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface SearchDialogProps {
  isOpen: boolean
  onClose: () => void
  onSelectActivity: (activity: Activity) => void
}

export const SearchDialog: React.FC<SearchDialogProps> = ({
  isOpen,
  onClose,
  onSelectActivity,
}) => {
  const { databases } = useAppStore()
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [activities, setActivities] = useState<Activity[]>([])
  const [isLoading, setIsLoading] = useState(false)

  // Set default database when dialog opens
  useEffect(() => {
    if (isOpen && databases.length > 0 && !selectedDatabase) {
      setSelectedDatabase(databases[0].name)
    }
  }, [isOpen, databases, selectedDatabase])

  // Search activities
  const searchActivities = useCallback(async () => {
    if (!selectedDatabase || !searchTerm.trim()) {
      setActivities([])
      return
    }

    setIsLoading(true)
    try {
      const result = await api.getActivities(selectedDatabase, 0, 50, searchTerm)
      setActivities(result.activities)
    } catch (error) {
      console.error('Failed to search activities:', error)
      setActivities([])
    } finally {
      setIsLoading(false)
    }
  }, [selectedDatabase, searchTerm])

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm.length >= 2) {
        searchActivities()
      } else {
        setActivities([])
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchTerm, searchActivities])

  const handleSelect = (activity: Activity) => {
    console.log('SearchDialog: Activity selected:', activity)
    onSelectActivity(activity)
    setSearchTerm('')
    setActivities([])
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Search & Add Activity</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Database Selector */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Database
            </label>
            <select
              value={selectedDatabase}
              onChange={(e) => setSelectedDatabase(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select database...</option>
              {databases.map((db) => (
                <option key={db.name} value={db.name}>
                  {db.name} ({db.num_activities} activities)
                </option>
              ))}
            </select>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by name or code..."
              className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
            />
            {isLoading && (
              <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-blue-500 animate-spin" />
            )}
          </div>

          {/* Results */}
          <div className="border rounded-lg overflow-hidden max-h-96 overflow-y-auto">
            {searchTerm.length < 2 ? (
              <div className="p-8 text-center text-gray-500">
                <Search className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p>Type at least 2 characters to search</p>
              </div>
            ) : activities.length === 0 && !isLoading ? (
              <div className="p-8 text-center text-gray-500">
                <p>No activities found</p>
                <p className="text-sm mt-1">Try a different search term</p>
              </div>
            ) : (
              <div className="divide-y">
                {activities.map((activity) => (
                  <button
                    key={`${activity.database}-${activity.code}`}
                    onClick={() => handleSelect(activity)}
                    className="w-full p-4 text-left hover:bg-blue-50 transition group"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium text-gray-900 group-hover:text-blue-700 transition">
                          {activity.name}
                        </h4>
                        <div className="flex items-center gap-3 mt-1 text-sm text-gray-600">
                          <span>📍 {activity.location}</span>
                          <span>📦 {activity.unit}</span>
                        </div>
                        <div className="text-xs text-gray-500 mt-1 font-mono">
                          {activity.code}
                        </div>
                      </div>
                      <div className="ml-4 px-3 py-1 bg-gray-100 group-hover:bg-blue-100 text-gray-700 group-hover:text-blue-700 text-xs rounded transition">
                        Add →
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-4 pt-4 border-t">
          <p className="text-xs text-gray-500">
            💡 <strong>Tip:</strong> After adding activities, drag from one node to
            another to create connections (exchanges)
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
