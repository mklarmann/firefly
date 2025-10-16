/**
 * Activity Selector Component
 *
 * Reusable component for selecting an activity (includes database selection)
 */
import { useState, useEffect } from 'react'
import type { Activity, Database } from '@/types/api'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Check, ChevronsUpDown, Plus } from 'lucide-react'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { DatabaseSelector } from './DatabaseSelector'
import { api } from '@/services/api'

interface ActivitySelectorProps {
  databases: Database[]
  selectedDatabase: string | null
  selectedActivity: Activity | null
  onSelectDatabase: (name: string) => void
  onSelectActivity: (activity: Activity) => void
  onDatabaseCreated?: (databaseName: string) => void
  onActivityCreated?: (activity: Activity) => void
  showLabels?: boolean
  showCreateButtons?: boolean
}

export function ActivitySelector({
  databases,
  selectedDatabase,
  selectedActivity,
  onSelectDatabase,
  onSelectActivity,
  onDatabaseCreated,
  onActivityCreated,
  showLabels = true,
  showCreateButtons = true,
}: ActivitySelectorProps) {
  const [activities, setActivities] = useState<Activity[]>([])
  const [loadingActivities, setLoadingActivities] = useState(false)
  const [open, setOpen] = useState(false)
  const [newActivityDialogOpen, setNewActivityDialogOpen] = useState(false)
  const [newActivityForm, setNewActivityForm] = useState({
    name: '',
    code: '',
    unit: 'kg',
    location: 'GLO',
    productionAmount: 1,
  })

  // Load activities when database is selected
  useEffect(() => {
    const loadActivities = async () => {
      if (!selectedDatabase) {
        setActivities([])
        return
      }

      setLoadingActivities(true)
      try {
        const result = await api.getActivities(selectedDatabase, 0, 50000)
        setActivities(result.activities)
      } catch (err) {
        console.error('Failed to load activities:', err)
        setActivities([])
      } finally {
        setLoadingActivities(false)
      }
    }

    loadActivities()
  }, [selectedDatabase])

  const handleActivitySelect = (activityCode: string) => {
    const activity = activities.find((a) => a.code === activityCode)
    if (activity) {
      onSelectActivity(activity)
      setOpen(false)
    }
  }

  const handleCreateActivity = async () => {
    if (!selectedDatabase) return

    const { name, code, unit, location, productionAmount } = newActivityForm

    if (!name || !code) {
      console.error('Name and code are required')
      return
    }

    try {
      // Create activity in backend
      await api.createActivity(selectedDatabase, code, name, unit, location)

      // Update the production exchange amount if different from 1
      if (productionAmount !== 1) {
        try {
          const detail = await api.getActivity(selectedDatabase, code)
          if (detail.exchanges.production && detail.exchanges.production.length > 0) {
            const prodExchange = detail.exchanges.production[0]
            if (prodExchange.input_key) {
              await api.updateExchange(
                selectedDatabase,
                code,
                prodExchange.input_key[0],
                prodExchange.input_key[1],
                productionAmount
              )
            }
          }
        } catch (err) {
          console.error('Failed to update production amount:', err)
        }
      }

      // Create activity object
      const newActivity: Activity = {
        key: [selectedDatabase, code],
        name,
        code,
        unit,
        location,
        database: selectedDatabase,
      }

      // Notify parent and reload activities
      onSelectActivity(newActivity)
      if (onActivityCreated) {
        onActivityCreated(newActivity)
      }

      // Close dialog and reset form
      setNewActivityDialogOpen(false)
      setNewActivityForm({
        name: '',
        code: '',
        unit: 'kg',
        location: 'GLO',
        productionAmount: 1,
      })

      // Reload activities list
      const result = await api.getActivities(selectedDatabase, 0, 50000)
      setActivities(result.activities)
    } catch (err) {
      console.error('Failed to create activity:', err)
      // TODO: Show error toast
    }
  }

  return (
    <div className="space-y-4">
      {/* Database Selector */}
      <DatabaseSelector
        databases={databases}
        selectedDatabase={selectedDatabase}
        onSelectDatabase={onSelectDatabase}
        onDatabaseCreated={onDatabaseCreated}
        showLabel={showLabels}
        showCreateButton={showCreateButtons}
      />

      {/* Activity Selector */}
      {selectedDatabase && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            {showLabels && (
              <Label htmlFor="activity-select" className="text-sm font-medium">
                Activity
              </Label>
            )}
            {showCreateButtons && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setNewActivityDialogOpen(true)}
                data-testid="new-activity-button"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                New
              </Button>
            )}
          </div>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                id="activity-select"
                variant="outline"
                role="combobox"
                aria-expanded={open}
                className="w-full justify-between"
                data-testid="activity-select-button"
                disabled={loadingActivities}
              >
                {selectedActivity ? (
                  <span className="truncate">{selectedActivity.name}</span>
                ) : loadingActivities ? (
                  'Loading activities...'
                ) : (
                  'Select activity...'
                )}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[600px] p-0" align="start">
              <Command>
                <CommandInput placeholder="Search activities..." />
                <CommandList>
                  <CommandEmpty>No activities found.</CommandEmpty>
                  <CommandGroup>
                    {activities.map((activity) => (
                      <CommandItem
                        key={`${activity.database}-${activity.code}`}
                        value={`${activity.name} ${activity.location} ${activity.code}`}
                        onSelect={() => handleActivitySelect(activity.code)}
                        data-testid={`activity-option-${activity.code}`}
                      >
                        <Check
                          className={cn(
                            'mr-2 h-4 w-4',
                            selectedActivity?.code === activity.code
                              ? 'opacity-100'
                              : 'opacity-0'
                          )}
                        />
                        <div className="flex-1 overflow-hidden">
                          <div className="font-medium truncate">{activity.name}</div>
                          <div className="text-sm text-muted-foreground truncate">
                            {activity.location} • {activity.unit}
                          </div>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      )}

      {/* New Activity Dialog */}
      <Dialog open={newActivityDialogOpen} onOpenChange={setNewActivityDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create New Activity</DialogTitle>
            <DialogDescription>
              Create a new activity in {selectedDatabase}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="new-activity-name">Name *</Label>
              <Input
                id="new-activity-name"
                placeholder="e.g. Electricity production, wind"
                value={newActivityForm.name}
                onChange={(e) =>
                  setNewActivityForm({ ...newActivityForm, name: e.target.value })
                }
                data-testid="new-activity-name-input"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-activity-code">Code *</Label>
              <Input
                id="new-activity-code"
                placeholder="e.g. elec_wind_001"
                value={newActivityForm.code}
                onChange={(e) =>
                  setNewActivityForm({ ...newActivityForm, code: e.target.value })
                }
                data-testid="new-activity-code-input"
              />
              <p className="text-xs text-muted-foreground">
                Unique identifier for this activity
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="new-activity-production">Production Amount *</Label>
                <Input
                  id="new-activity-production"
                  type="number"
                  step="0.01"
                  min="0"
                  value={newActivityForm.productionAmount}
                  onChange={(e) =>
                    setNewActivityForm({
                      ...newActivityForm,
                      productionAmount: parseFloat(e.target.value) || 1,
                    })
                  }
                  data-testid="new-activity-production-input"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-activity-unit">Unit *</Label>
                <Input
                  id="new-activity-unit"
                  placeholder="e.g. kg, kWh"
                  value={newActivityForm.unit}
                  onChange={(e) =>
                    setNewActivityForm({ ...newActivityForm, unit: e.target.value })
                  }
                  data-testid="new-activity-unit-input"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-activity-location">Location</Label>
              <Input
                id="new-activity-location"
                placeholder="e.g. GLO, US, CH"
                value={newActivityForm.location}
                onChange={(e) =>
                  setNewActivityForm({ ...newActivityForm, location: e.target.value })
                }
                data-testid="new-activity-location-input"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setNewActivityDialogOpen(false)
                setNewActivityForm({
                  name: '',
                  code: '',
                  unit: 'kg',
                  location: 'GLO',
                  productionAmount: 1,
                })
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateActivity}
              disabled={!newActivityForm.name || !newActivityForm.code}
              data-testid="create-activity-button"
            >
              Create Activity
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
