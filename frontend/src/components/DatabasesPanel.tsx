/**
 * Databases Panel Component
 *
 * Displays databases in a grid with click-to-select functionality
 */

import { useState } from 'react'
import { PlusCircle } from 'lucide-react'
import type { Database } from '@/types/api'
import { Button } from '@/components/ui/button'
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
  onDatabaseCreated
}: DatabasesPanelProps) {
  const [createDatabaseOpen, setCreateDatabaseOpen] = useState(false);
  
  const handleDatabaseCreated = () => {
    if (onDatabaseCreated) {
      onDatabaseCreated();
    }
  };
  
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="border-b border-border p-4 flex justify-between items-center">
        <div>
          <h2 className="text-lg font-semibold">Databases</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {databases.length} database{databases.length !== 1 ? 's' : ''} available
          </p>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          className="flex items-center gap-1"
          onClick={() => setCreateDatabaseOpen(true)}
          data-testid="create-database-button"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Add Database</span>
        </Button>
      </div>
      
      <CreateDatabaseDialog
        open={createDatabaseOpen}
        onOpenChange={setCreateDatabaseOpen}
        onDatabaseCreated={handleDatabaseCreated}
      />

      <div className="p-4">
        {databases.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No databases in current project
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {databases.map((db) => (
              <button
                key={db.name}
                onClick={() => onSelectDatabase(db.name)}
                className={`p-3 rounded-md border text-left transition-colors ${
                  selectedDatabase === db.name
                    ? 'border-primary bg-primary/10'
                    : 'border-border hover:border-primary/50 hover:bg-accent'
                }`}
                data-testid={`database-${db.name}`}
              >
                <div className="font-medium truncate">{db.name}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
