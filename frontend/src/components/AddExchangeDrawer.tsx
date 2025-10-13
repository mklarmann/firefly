/**
 * Add Exchange Drawer Component
 *
 * Features:
 * - Search for activities to add as exchanges
 * - Select exchange type (technosphere/biosphere/production)
 * - Set amount
 * - Real-time activity search with debouncing
 */

import { useState, useEffect } from 'react'
import { Plus, Search, Loader2 } from 'lucide-react'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { api } from '@/services/api'
import type { Activity, ExchangeCreate } from '@/types/api'

interface AddExchangeDrawerProps {
  isOpen: boolean
  onClose: () => void
  onAdd: (exchange: ExchangeCreate) => Promise<void>
  activityDatabase: string
  activityCode: string
}

export function AddExchangeDrawer({
  isOpen,
  onClose,
  onAdd,
  activityDatabase,
  activityCode
}: AddExchangeDrawerProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [searchResults, setSearchResults] = useState<Activity[]>([])
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null)
  const [amount, setAmount] = useState<string>('1.0')
  const [exchangeType, setExchangeType] = useState<'technosphere' | 'biosphere' | 'production'>('technosphere')
  const [isSearching, setIsSearching] = useState(false)
  const [isAdding, setIsAdding] = useState(false)

  // Debounced search
  useEffect(() => {
    if (searchTerm.length < 2) {
      setSearchResults([])
      return
    }

    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const results = await api.searchActivities(searchTerm, 50)
        setSearchResults(results)
      } catch (error) {
        console.error('Search failed:', error)
        setSearchResults([])
      } finally {
        setIsSearching(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchTerm])

  const handleAdd = async () => {
    if (!selectedActivity) return

    setIsAdding(true)
    try {
      const exchange: ExchangeCreate = {
        input_database: selectedActivity.database,
        input_code: selectedActivity.code,
        amount: parseFloat(amount),
        type: exchangeType,
        unit: selectedActivity.unit
      }

      await onAdd(exchange)

      // Reset form
      setSearchTerm('')
      setSearchResults([])
      setSelectedActivity(null)
      setAmount('1.0')
      setExchangeType('technosphere')
      onClose()
    } catch (error) {
      console.error('Failed to add exchange:', error)
    } finally {
      setIsAdding(false)
    }
  }

  const handleSelectActivity = (activity: Activity) => {
    setSelectedActivity(activity)
    setSearchTerm(activity.name)
    setSearchResults([])
  }

  return (
    <Drawer open={isOpen} onOpenChange={onClose}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Add Exchange</DrawerTitle>
          <DrawerDescription>
            Search for an activity to add as a new exchange to this activity
          </DrawerDescription>
        </DrawerHeader>

        <div className="px-4 py-4 space-y-4">
          {/* Search Activity */}
          <div className="space-y-2">
            <Label htmlFor="activity-search">Search Activity</Label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="activity-search"
                data-testid="exchange-activity-search"
                placeholder="Search by name or code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
              {isSearching && (
                <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-muted-foreground" />
              )}
            </div>

            {/* Search Results */}
            {searchResults.length > 0 && (
              <ScrollArea className="h-[200px] border rounded-md">
                <div className="p-2 space-y-1">
                  {searchResults.map((activity) => (
                    <button
                      key={`${activity.database}-${activity.code}`}
                      data-testid={`activity-result-${activity.code}`}
                      onClick={() => handleSelectActivity(activity)}
                      className="w-full text-left p-3 hover:bg-muted rounded-lg transition-colors"
                    >
                      <div className="font-medium text-sm">{activity.name}</div>
                      <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                        <Badge variant="outline" className="text-xs">{activity.database}</Badge>
                        <span>{activity.location || 'Global'}</span>
                        <span>{activity.unit}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            )}

            {searchTerm.length >= 2 && searchResults.length === 0 && !isSearching && (
              <p className="text-sm text-muted-foreground text-center py-4">
                No activities found matching "{searchTerm}"
              </p>
            )}
          </div>

          {/* Selected Activity Display */}
          {selectedActivity && (
            <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                Selected: {selectedActivity.name}
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                {selectedActivity.database} • {selectedActivity.location || 'Global'}
              </p>
            </div>
          )}

          {/* Exchange Type */}
          <div className="space-y-2">
            <Label htmlFor="exchange-type">Exchange Type</Label>
            <Select value={exchangeType} onValueChange={(value: typeof exchangeType) => setExchangeType(value)}>
              <SelectTrigger id="exchange-type" data-testid="exchange-type-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="technosphere">Technosphere (Input)</SelectItem>
                <SelectItem value="biosphere">Biosphere (Environmental Flow)</SelectItem>
                <SelectItem value="production">Production (Output)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Amount */}
          <div className="space-y-2">
            <Label htmlFor="exchange-amount">Amount</Label>
            <Input
              id="exchange-amount"
              data-testid="exchange-amount-input"
              type="number"
              step="0.001"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1.0"
            />
            {selectedActivity && (
              <p className="text-xs text-muted-foreground">
                Unit: {selectedActivity.unit}
              </p>
            )}
          </div>
        </div>

        <DrawerFooter>
          <Button
            data-testid="add-exchange-button"
            onClick={handleAdd}
            disabled={!selectedActivity || isAdding}
          >
            {isAdding ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Adding...
              </>
            ) : (
              <>
                <Plus className="mr-2 h-4 w-4" />
                Add Exchange
              </>
            )}
          </Button>
          <DrawerClose asChild>
            <Button variant="outline" data-testid="cancel-add-exchange-button">
              Cancel
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
