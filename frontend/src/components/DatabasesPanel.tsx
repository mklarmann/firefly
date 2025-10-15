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
  onDatabaseCreated?: () => void
}

export function DatabasesPanel({
  databases,
  selectedDatabase,
  onSelectDatabase,
  onDatabaseCreated,
}: DatabasesPanelProps) {
  const [open, setOpen] = useState(false)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)

  const handleDatabaseSelect = (databaseName: string) => {
    onSelectDatabase(databaseName)
    setOpen(false)
  }

  const handleDatabaseCreated = () => {
    onDatabaseCreated?.()
  }

  const selectedDb = databases.find((db) => db.name === selectedDatabase)

  return (
    <>
      <div className="space-y-2">
        {databases.length === 0 ? (
          <div className="text-center py-4 text-muted-foreground text-sm">
            No databases in current project
          </div>
        ) : (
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
        )}

        {/* Create Database Button */}
        <Button
          variant="outline"
          className="w-full justify-start"
          onClick={() => setCreateDialogOpen(true)}
          data-testid="create-database-button"
        >
          <Plus className="mr-2 h-4 w-4" />
          New Database
        </Button>
      </div>

      {/* Create Database Dialog */}
      <CreateDatabaseDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onDatabaseCreated={handleDatabaseCreated}
      />
    </>
  )
}
