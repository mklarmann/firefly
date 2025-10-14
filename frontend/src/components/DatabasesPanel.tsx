/**
 * Databases Panel Component
 *
 * Displays databases in a grid with click-to-select functionality
 */

import type { Database } from '@/types/api'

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
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="border-b border-border p-4">
        <h2 className="text-lg font-semibold">Databases</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {databases.length} database{databases.length !== 1 ? 's' : ''} available
        </p>
      </div>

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
