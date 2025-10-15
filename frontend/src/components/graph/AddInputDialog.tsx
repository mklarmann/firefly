/**
 * Add Input Dialog Component
 * Appears when user drags a connection to empty space
 * Allows selecting existing activity or creating new one
 */

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { api } from '@/services/api'
import type { Activity, Database } from '@/types/api'

interface AddInputDialogProps {
  open: boolean
  onClose: () => void
  onSelectExisting: (database: string, code: string) => void
  onCreateNew: (database: string, code: string, name: string, unit: string, location: string) => void
  databases: Database[]
  sourceNodeId: string | null
}

export function AddInputDialog({
  open,
  onClose,
  onSelectExisting,
  onCreateNew,
  databases,
  sourceNodeId,
}: AddInputDialogProps) {
  const [mode, setMode] = useState<'existing' | 'new'>('existing')

  // Existing activity selection
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null)
  const [activityOpen, setActivityOpen] = useState(false)
  const [filteredActivities, setFilteredActivities] = useState<Activity[]>([])
  const [loadingActivities, setLoadingActivities] = useState(false)

  // New activity creation
  const [newDatabase, setNewDatabase] = useState<string>('')
  const [newCode, setNewCode] = useState<string>('')
  const [newName, setNewName] = useState<string>('')
  const [newUnit, setNewUnit] = useState<string>('kilogram')
  const [newLocation, setNewLocation] = useState<string>('GLO')

  // Fetch activities when database changes
  useEffect(() => {
    const fetchActivities = async () => {
      if (!selectedDatabase) {
        setFilteredActivities([])
        setSelectedActivity(null)
        return
      }

      // Clear selected activity when database changes
      setSelectedActivity(null)
      setLoadingActivities(true)
      try {
        const result = await api.getActivities(selectedDatabase, 0, 50000)
        setFilteredActivities(result.activities)
      } catch (error) {
        console.error('Failed to load activities:', error)
        setFilteredActivities([])
      } finally {
        setLoadingActivities(false)
      }
    }

    fetchActivities()
  }, [selectedDatabase])

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (!open) {
      setMode('existing')
      setSelectedDatabase('')
      setSelectedActivity(null)
      setNewDatabase('')
      setNewCode('')
      setNewName('')
      setNewUnit('kilogram')
      setNewLocation('GLO')
    }
  }, [open])

  const handleSelectExisting = () => {
    if (selectedActivity) {
      onSelectExisting(selectedActivity.database, selectedActivity.code)
      onClose()
    }
  }

  const handleCreateNew = () => {
    if (newDatabase && newCode && newName) {
      onCreateNew(newDatabase, newCode, newName, newUnit, newLocation)
      onClose()
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="add-input-dialog">
        <DialogHeader>
          <DialogTitle>Add Input Activity</DialogTitle>
          <DialogDescription>
            {sourceNodeId
              ? `Select or create an activity to add as input`
              : 'Choose an existing activity or create a new one'}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={mode} onValueChange={(v) => setMode(v as 'existing' | 'new')}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="existing" data-testid="tab-existing">
              Select Existing
            </TabsTrigger>
            <TabsTrigger value="new" data-testid="tab-new">
              Create New
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Select Existing Activity */}
          <TabsContent value="existing" className="space-y-4">
            {/* Database Selection */}
            <div className="space-y-2">
              <Label htmlFor="database-select">Database</Label>
              <Select value={selectedDatabase} onValueChange={setSelectedDatabase}>
                <SelectTrigger id="database-select" data-testid="existing-database-select">
                  <SelectValue placeholder="Select database..." />
                </SelectTrigger>
                <SelectContent>
                  {databases.map((db) => (
                    <SelectItem key={db.name} value={db.name}>
                      {db.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Activity Selection */}
            {selectedDatabase && (
              <div className="space-y-2">
                <Label htmlFor="activity-select">Activity</Label>
                <Popover open={activityOpen} onOpenChange={setActivityOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="activity-select"
                      variant="outline"
                      role="combobox"
                      aria-expanded={activityOpen}
                      className="w-full justify-between"
                      data-testid="existing-activity-select"
                      disabled={loadingActivities}
                    >
                      {loadingActivities ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          <span>Loading activities...</span>
                        </>
                      ) : selectedActivity ? (
                        <span className="truncate">{selectedActivity.name}</span>
                      ) : (
                        "Select activity..."
                      )}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[550px] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Search activities..." />
                      <CommandList>
                        {loadingActivities ? (
                          <div className="flex items-center justify-center p-4">
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            <span className="text-sm text-muted-foreground">
                              Loading activities...
                            </span>
                          </div>
                        ) : (
                          <>
                            <CommandEmpty>No activities found.</CommandEmpty>
                            <CommandGroup>
                              {filteredActivities.slice(0, 100).map((activity) => (
                                <CommandItem
                                  key={`${activity.database}-${activity.code}`}
                                  value={`${activity.name} ${activity.location} ${activity.code}`}
                                  onSelect={() => {
                                    setSelectedActivity(activity)
                                    setActivityOpen(false)
                                  }}
                                  data-testid={`activity-option-${activity.code}`}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      selectedActivity?.code === activity.code
                                        ? "opacity-100"
                                        : "opacity-0"
                                    )}
                                  />
                                  <div className="flex-1 overflow-hidden">
                                    <div className="font-medium truncate">
                                      {activity.name}
                                    </div>
                                    <div className="text-sm text-muted-foreground truncate">
                                      {activity.location} • {activity.unit}
                                    </div>
                                  </div>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </>
                        )}
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            )}
          </TabsContent>

          {/* Tab 2: Create New Activity */}
          <TabsContent value="new" className="space-y-4">
            {/* Database Selection */}
            <div className="space-y-2">
              <Label htmlFor="new-database-select">Database</Label>
              <Select value={newDatabase} onValueChange={setNewDatabase}>
                <SelectTrigger id="new-database-select" data-testid="new-database-select">
                  <SelectValue placeholder="Select database..." />
                </SelectTrigger>
                <SelectContent>
                  {databases.map((db) => (
                    <SelectItem key={db.name} value={db.name}>
                      {db.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Activity Code */}
            <div className="space-y-2">
              <Label htmlFor="new-code">Activity Code</Label>
              <Input
                id="new-code"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="e.g., my-activity-001"
                data-testid="new-activity-code"
              />
            </div>

            {/* Activity Name */}
            <div className="space-y-2">
              <Label htmlFor="new-name">Activity Name</Label>
              <Input
                id="new-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Electricity production"
                data-testid="new-activity-name"
              />
            </div>

            {/* Unit and Location */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="new-unit">Unit</Label>
                <Input
                  id="new-unit"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  placeholder="e.g., kilogram"
                  data-testid="new-activity-unit"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-location">Location</Label>
                <Input
                  id="new-location"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="e.g., GLO"
                  data-testid="new-activity-location"
                />
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {mode === 'existing' ? (
            <Button
              onClick={handleSelectExisting}
              disabled={!selectedActivity}
              data-testid="add-existing-button"
            >
              Add Input
            </Button>
          ) : (
            <Button
              onClick={handleCreateNew}
              disabled={!newDatabase || !newCode || !newName}
              data-testid="create-new-button"
            >
              Create & Add
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
