/**
 * Databases Panel Component
 *
 * Displays databases in a searchable dropdown (combobox)
 */

import { useState } from 'react'
import type { Database } from '@/types/api'
import { Button } from '@/components/ui/button'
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
import { cn } from '@/lib/utils'
import { CreateDatabaseDialog } from '@/components/CreateDatabaseDialog'

interface DatabasesPanelProps {
  databases: Database[]
  selectedDatabase: string | null
  onSelectDatabase: (name: string) => void
  onDatabaseCreated?: (databaseName: string) => void
  createDialogOpen?: boolean
  onCreateDialogChange?: (open: boolean) => void
}

export function DatabasesPanel({
  databases,
  selectedDatabase,
  onSelectDatabase,
  onDatabaseCreated,
  createDialogOpen = false,
  onCreateDialogChange,
}: DatabasesPanelProps) {
  const [open, setOpen] = useState(false)

  const handleDatabaseSelect = (databaseName: string) => {
    onSelectDatabase(databaseName)
    setOpen(false)
  }

  const handleDatabaseCreated = (databaseName: string) => {
    onDatabaseCreated?.(databaseName)
  }

  const selectedDb = databases.find((db) => db.name === selectedDatabase)

  return (
    <>
      {databases.length === 0 ? (
        <div className="flex items-center gap-2">
          <div className="flex-1 text-center py-4 text-muted-foreground text-sm">
            No databases in current project
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => onCreateDialogChange?.(true)}
            data-testid="create-database-button"
            className="shrink-0"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                id="database-select"
                variant="outline"
                role="combobox"
                aria-expanded={open}
                className="flex-1 justify-between"
                data-testid="database-select-button"
              >
                {selectedDb ? (
                  <span className="truncate">{selectedDb.name}</span>
                ) : (
                  'Select database...'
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
                            'mr-2 h-4 w-4',
                            selectedDatabase === db.name
                              ? 'opacity-100'
                              : 'opacity-0'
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
          <Button
            variant="outline"
            size="icon"
            onClick={() => onCreateDialogChange?.(true)}
            data-testid="create-database-button"
            className="shrink-0"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Create Database Dialog */}
      <CreateDatabaseDialog
        open={createDialogOpen}
        onOpenChange={onCreateDialogChange || (() => {})}
        onDatabaseCreated={handleDatabaseCreated}
      />
    </>
  )
}
