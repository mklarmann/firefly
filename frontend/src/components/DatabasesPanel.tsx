/**
 * Databases Panel Component
 *
 * Displays databases in a searchable dropdown (combobox)
 */

import { useState } from 'react'
import type { Database } from '@/types/api'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Check, ChevronsUpDown } from 'lucide-react'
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
import { cn } from '@/lib/utils'

interface DatabasesPanelProps {
  databases: Database[]
  selectedDatabase: string | null
  onSelectDatabase: (name: string) => void
}

export function DatabasesPanel({
  databases,
  selectedDatabase,
  onSelectDatabase,
}: DatabasesPanelProps) {
  const [open, setOpen] = useState(false)

  const handleDatabaseSelect = (databaseName: string) => {
    onSelectDatabase(databaseName)
    setOpen(false)
  }

  const selectedDb = databases.find(db => db.name === selectedDatabase)

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="space-y-2">
        <Label htmlFor="database-select">Select Database</Label>
        <p className="text-sm text-muted-foreground">
          {databases.length} database{databases.length !== 1 ? 's' : ''} available
        </p>

        {databases.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No databases in current project
          </div>
        ) : (
          <>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  id="database-select"
                  variant="outline"
                  role="combobox"
                  aria-expanded={open}
                  className="w-full justify-between"
                  data-testid="database-select-button"
                >
                  {selectedDb ? (
                    <span className="truncate">{selectedDb.name}</span>
                  ) : (
                    "Select database..."
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[600px] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search databases..." />
                  <CommandList>
                    <CommandEmpty>No databases found.</CommandEmpty>
                    <CommandGroup>
                      {databases.map((db) => (
                        <CommandItem
                          key={db.name}
                          value={db.name}
                          onSelect={() => handleDatabaseSelect(db.name)}
                          data-testid={`database-option-${db.name}`}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedDatabase === db.name ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <div className="font-medium">{db.name}</div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {selectedDb && (
              <div className="p-3 bg-blue-50 dark:bg-blue-950 rounded border border-blue-200 dark:border-blue-800">
                <div className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  Selected Database:
                </div>
                <div className="font-semibold text-blue-900 dark:text-blue-100">
                  {selectedDb.name}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
