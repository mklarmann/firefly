/**
 * Database Selector Component
 *
 * Reusable component for selecting databases with create functionality
 */
import { useState } from 'react'
import type { Database } from '@/types/api'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Plus } from 'lucide-react'
import { DatabasesPanel } from '@/components/DatabasesPanel'

interface DatabaseSelectorProps {
  databases: Database[]
  selectedDatabase: string | null
  onSelectDatabase: (name: string) => void
  onDatabaseCreated?: (databaseName: string) => void
  showLabel?: boolean
  showCreateButton?: boolean
}

export function DatabaseSelector({
  databases,
  selectedDatabase,
  onSelectDatabase,
  onDatabaseCreated,
  showLabel = true,
  showCreateButton = true,
}: DatabaseSelectorProps) {
  const [createDatabaseDialogOpen, setCreateDatabaseDialogOpen] = useState(false)

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        {showLabel && <Label className="text-sm font-medium">Database</Label>}
        {showCreateButton && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCreateDatabaseDialogOpen(true)}
            data-testid="create-database-button"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            New
          </Button>
        )}
      </div>
      <DatabasesPanel
        databases={databases}
        selectedDatabase={selectedDatabase}
        onSelectDatabase={onSelectDatabase}
        onDatabaseCreated={onDatabaseCreated}
        createDialogOpen={createDatabaseDialogOpen}
        onCreateDialogChange={setCreateDatabaseDialogOpen}
      />
    </div>
  )
}
