import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/services/api'
import { Loader2, Database as DatabaseIcon } from 'lucide-react'

interface CreateDatabaseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDatabaseCreated: (databaseName: string) => void
}

export function CreateDatabaseDialog({
  open,
  onOpenChange,
  onDatabaseCreated,
}: CreateDatabaseDialogProps) {
  const [databaseName, setDatabaseName] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCreate = async () => {
    if (!databaseName.trim()) {
      setError('Please enter a database name')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const createdDbName = databaseName.trim()
      await api.createDatabase(createdDbName)

      // Close dialog and notify parent with the created database name
      onOpenChange(false)
      onDatabaseCreated(createdDbName)

      // Reset form
      setDatabaseName('')
    } catch (err: unknown) {
      console.error('Failed to create database:', err)
      const error = err as {
        response?: { data?: { detail?: string } }
        message?: string
      }
      setError(
        error.response?.data?.detail ||
          error.message ||
          'Failed to create database'
      )
    } finally {
      setIsLoading(false)
    }
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen && !isLoading) {
      // Reset form when closing
      setDatabaseName('')
      setError(null)
    }
    onOpenChange(newOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DatabaseIcon className="h-5 w-5" />
            Create New Database
          </DialogTitle>
          <DialogDescription>
            Create a new empty database in the current project.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Database Name */}
          <div className="space-y-2">
            <Label htmlFor="database-name">Database Name</Label>
            <Input
              id="database-name"
              placeholder="my_new_database"
              value={databaseName}
              onChange={(e) => setDatabaseName(e.target.value)}
              disabled={isLoading}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isLoading) {
                  handleCreate()
                }
              }}
              data-testid="database-name-input"
            />
            <p className="text-xs text-muted-foreground">
              Use lowercase letters, numbers, and underscores
            </p>
          </div>

          {/* Error Display */}
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleCreate}
            disabled={isLoading || !databaseName.trim()}
            data-testid="create-database-button"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              'Create Database'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
