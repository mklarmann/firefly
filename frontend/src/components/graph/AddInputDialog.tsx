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
import { useActivitySearch } from '@/hooks/useActivitySearch'
import { useDatabaseSelection } from '@/hooks/useDatabaseSelection'

interface AddInputDialogProps {
  open: boolean
  onClose: () => void
  onSelectExisting: (database: string, code: string) => void
  onCreateNew: (database: string, code: string, name: string, unit: string, location: string) => void
  onSelectBiosphereFlow: (database: string, code: string) => void
  databases: Database[]
  sourceNodeId: string | null
}

export function AddInputDialog({
  open,
  onClose,
  onSelectExisting,
  onCreateNew,
  onSelectBiosphereFlow,
  databases,
  sourceNodeId,
}: AddInputDialogProps) {
  const [mode, setMode] = useState<'existing' | 'new' | 'biosphere'>('existing')

  // Existing activity selection
  const {
    selectedDatabase,
    setSelectedDatabase,
  } = useDatabaseSelection()
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null)
  const [activityOpen, setActivityOpen] = useState(false)
  const [allActivities, setAllActivities] = useState<Activity[]>([])
  const [loadingActivities, setLoadingActivities] = useState(false)

  // Activity search with Fuse.js
  const {
    searchQuery: activitySearchQuery,
    setSearchQuery: setActivitySearchQuery,
    filteredActivities: searchedActivities,
  } = useActivitySearch({
    activities: allActivities,
    threshold: 0.5,
  })

  // New activity creation
  const {
    selectedDatabase: newDatabase,
    setSelectedDatabase: setNewDatabase,
  } = useDatabaseSelection()
  const [newCode, setNewCode] = useState<string>('')
  const [newName, setNewName] = useState<string>('')
  const [newUnit, setNewUnit] = useState<string>('kilogram')
  const [newLocation, setNewLocation] = useState<string>('GLO')

  // Biosphere flow selection
  const {
    selectedDatabase: biosphereDatabase,
    setSelectedDatabase: setBiosphereDatabase,
  } = useDatabaseSelection()
  const [selectedBiosphereFlow, setSelectedBiosphereFlow] = useState<Activity | null>(null)
  const [biosphereFlowOpen, setBiosphereFlowOpen] = useState(false)
  const [allBiosphereFlows, setAllBiosphereFlows] = useState<Activity[]>([])
  const [loadingBiosphereFlows, setLoadingBiosphereFlows] = useState(false)

  // Biosphere flow search with Fuse.js
  const {
    searchQuery: biosphereSearchQuery,
    setSearchQuery: setBiosphereSearchQuery,
    filteredActivities: searchedBiosphereFlows,
  } = useActivitySearch({
    activities: allBiosphereFlows,
    threshold: 0.5,
  })

  // Fetch activities when database changes
  useEffect(() => {
    const fetchActivities = async () => {
      if (!selectedDatabase) {
        setAllActivities([])
        setSelectedActivity(null)
        return
      }

      // Clear selected activity when database changes
      setSelectedActivity(null)
      setLoadingActivities(true)
      try {
        const result = await api.getActivities(selectedDatabase)
        setAllActivities(result.activities)
      } catch (error) {
        console.error('Failed to load activities:', error)
        setAllActivities([])
      } finally {
        setLoadingActivities(false)
      }
    }

    fetchActivities()
  }, [selectedDatabase])

  // Fetch biosphere flows when biosphere database changes
  useEffect(() => {
    const fetchBiosphereFlows = async () => {
      if (!biosphereDatabase) {
        setAllBiosphereFlows([])
        setSelectedBiosphereFlow(null)
        return
      }

      // Clear selected flow when database changes
      setSelectedBiosphereFlow(null)
      setLoadingBiosphereFlows(true)
      try {
        const result = await api.getActivities(biosphereDatabase)
        setAllBiosphereFlows(result.activities)
      } catch (error) {
        console.error('Failed to load biosphere flows:', error)
        setAllBiosphereFlows([])
      } finally {
        setLoadingBiosphereFlows(false)
      }
    }

    fetchBiosphereFlows()
  }, [biosphereDatabase])

  // Auto-select databases when dialog opens
  useEffect(() => {
    if (open && sourceNodeId) {
      // Parse source node ID to get database name (format: "database::code")
      const [sourceDatabase] = sourceNodeId.split('::')

      // Auto-select source node's database for "Existing Activity" and "New Activity"
      setSelectedDatabase(sourceDatabase)
      setNewDatabase(sourceDatabase)

      // Auto-select first biosphere database for "Elementary Flow"
      const biosphereDb = databases.find(db =>
        db.name.toLowerCase().includes('biosphere')
      )
      if (biosphereDb) {
        setBiosphereDatabase(biosphereDb.name)
      }
    }
  }, [
    open,
    sourceNodeId,
    databases,
    setSelectedDatabase,
    setNewDatabase,
    setBiosphereDatabase,
  ])

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (!open) {
      setMode('existing')
      setSelectedDatabase('')
      setSelectedActivity(null)
      setActivitySearchQuery('')
      setNewDatabase('')
      setNewCode('')
      setNewName('')
      setNewUnit('kilogram')
      setNewLocation('GLO')
      setBiosphereDatabase('')
      setSelectedBiosphereFlow(null)
      setBiosphereSearchQuery('')
    }
  }, [
    open,
    setActivitySearchQuery,
    setBiosphereSearchQuery,
    setSelectedDatabase,
    setNewDatabase,
    setBiosphereDatabase,
  ])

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

  const handleSelectBiosphereFlow = () => {
    if (selectedBiosphereFlow) {
      onSelectBiosphereFlow(selectedBiosphereFlow.database, selectedBiosphereFlow.code)
      onClose()
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="add-input-dialog">
        <DialogHeader>
          <DialogTitle>Connect To</DialogTitle>
          <DialogDescription>
            {sourceNodeId
              ? `Select or create an activity to add as input`
              : 'Choose an existing activity or create a new one'}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={mode} onValueChange={(v) => setMode(v as 'existing' | 'new' | 'biosphere')}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="existing" data-testid="tab-existing">
              Existing Activity
            </TabsTrigger>
            <TabsTrigger value="new" data-testid="tab-new">
              New Activity
            </TabsTrigger>
            <TabsTrigger value="biosphere" data-testid="tab-biosphere">
              Elementary Flow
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
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder="Search activities..."
                        value={activitySearchQuery}
                        onValueChange={setActivitySearchQuery}
                      />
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
                              {searchedActivities.slice(0, 10000).map((activity) => (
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

          {/* Tab 3: Select Elementary Flow (Biosphere) */}
          <TabsContent value="biosphere" className="space-y-4">
            {/* Biosphere Database Selection */}
            <div className="space-y-2">
              <Label htmlFor="biosphere-database-select">Biosphere Database</Label>
              <Select value={biosphereDatabase} onValueChange={setBiosphereDatabase}>
                <SelectTrigger id="biosphere-database-select" data-testid="biosphere-database-select">
                  <SelectValue placeholder="Select biosphere database..." />
                </SelectTrigger>
                <SelectContent>
                  {databases
                    .filter(db => db.name.toLowerCase().includes('biosphere'))
                    .map((db) => (
                      <SelectItem key={db.name} value={db.name}>
                        {db.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            {/* Biosphere Flow Selection */}
            {biosphereDatabase && (
              <div className="space-y-2">
                <Label htmlFor="biosphere-flow-select">Elementary Flow</Label>
                <Popover open={biosphereFlowOpen} onOpenChange={setBiosphereFlowOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="biosphere-flow-select"
                      variant="outline"
                      role="combobox"
                      aria-expanded={biosphereFlowOpen}
                      className="w-full justify-between"
                      data-testid="biosphere-flow-select"
                      disabled={loadingBiosphereFlows}
                    >
                      {loadingBiosphereFlows ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          <span>Loading flows...</span>
                        </>
                      ) : selectedBiosphereFlow ? (
                        <span className="truncate">{selectedBiosphereFlow.name}</span>
                      ) : (
                        "Select elementary flow..."
                      )}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[550px] p-0" align="start">
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder="Search flows..."
                        value={biosphereSearchQuery}
                        onValueChange={setBiosphereSearchQuery}
                      />
                      <CommandList>
                        {loadingBiosphereFlows ? (
                          <div className="flex items-center justify-center p-4">
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            <span className="text-sm text-muted-foreground">
                              Loading flows...
                            </span>
                          </div>
                        ) : (
                          <>
                            <CommandEmpty>No elementary flows found.</CommandEmpty>
                            <CommandGroup>
                              {searchedBiosphereFlows.slice(0, 10000).map((flow) => (
                                <CommandItem
                                  key={`${flow.database}-${flow.code}`}
                                  value={`${flow.name} ${flow.location} ${flow.code}`}
                                  onSelect={() => {
                                    setSelectedBiosphereFlow(flow)
                                    setBiosphereFlowOpen(false)
                                  }}
                                  data-testid={`biosphere-flow-option-${flow.code}`}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      selectedBiosphereFlow?.code === flow.code
                                        ? "opacity-100"
                                        : "opacity-0"
                                    )}
                                  />
                                  <div className="flex-1 overflow-hidden">
                                    <div className="font-medium truncate">
                                      {flow.name}
                                    </div>
                                    <div className="text-sm text-muted-foreground truncate">
                                      {flow.location} • {flow.unit}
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
          ) : mode === 'new' ? (
            <Button
              onClick={handleCreateNew}
              disabled={!newDatabase || !newCode || !newName}
              data-testid="create-new-button"
            >
              Create & Add
            </Button>
          ) : (
            <Button
              onClick={handleSelectBiosphereFlow}
              disabled={!selectedBiosphereFlow}
              data-testid="add-biosphere-button"
            >
              Add Elementary Flow
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
