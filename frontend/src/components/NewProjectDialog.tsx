import { useState, useEffect } from 'react'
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
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { api } from '@/services/api'
import type { RemoteProject } from '@/types/api'
import { Loader2, FolderPlus, Cloud, FileArchive } from 'lucide-react'

interface NewProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onProjectCreated: () => void
}

type CreationMode = 'empty' | 'remote' | 'restore'

export function NewProjectDialog({ open, onOpenChange, onProjectCreated }: NewProjectDialogProps) {
  const [mode, setMode] = useState<CreationMode>('empty')
  const [projectName, setProjectName] = useState('')
  const [remoteProjects, setRemoteProjects] = useState<RemoteProject[]>([])
  const [selectedRemote, setSelectedRemote] = useState<string>('')
  const [backupFile, setBackupFile] = useState<File | null>(null)
  const [overwrite, setOverwrite] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingRemote, setIsLoadingRemote] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Load remote projects when mode switches to 'remote'
  useEffect(() => {
    if (mode === 'remote' && open && remoteProjects.length === 0) {
      loadRemoteProjects()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, open])

  const loadRemoteProjects = async () => {
    setIsLoadingRemote(true)
    setError(null)
    try {
      const projects = await api.getRemoteProjects()
      setRemoteProjects(projects)
      if (projects.length > 0) {
        setSelectedRemote(projects[0].name)
      }
    } catch (err: unknown) {
      console.error('Failed to load remote projects:', err)
      const error = err as { response?: { data?: { detail?: string } }; message?: string }
      setError(error.response?.data?.detail || error.message || 'Failed to load remote projects')
    } finally {
      setIsLoadingRemote(false)
    }
  }

  const handleCreate = async () => {
    if (mode === 'restore') {
      // Restore mode validation
      if (!backupFile) {
        setError('Please select a backup file to restore')
        return
      }
    } else {
      // Create mode validation
      if (!projectName.trim()) {
        setError('Please enter a project name')
        return
      }
    }

    setIsLoading(true)
    setError(null)

    try {
      if (mode === 'restore') {
        // Restore from backup
        await api.restoreProject(backupFile!, projectName.trim() || undefined, overwrite)
      } else {
        // Create new project (empty or from remote)
        const data = {
          name: projectName.trim(),
          remote_seed: mode === 'remote' ? selectedRemote : undefined,
        }
        await api.createProject(data)
      }

      // Close dialog and notify parent
      onOpenChange(false)
      onProjectCreated()

      // Reset form
      setProjectName('')
      setMode('empty')
      setSelectedRemote('')
      setBackupFile(null)
      setOverwrite(false)
    } catch (err: unknown) {
      console.error('Failed to create/restore project:', err)
      const error = err as { response?: { data?: { detail?: string } }; message?: string }
      setError(error.response?.data?.detail || error.message || 'Failed to create/restore project')
    } finally {
      setIsLoading(false)
    }
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen && !isLoading) {
      // Reset form when closing
      setProjectName('')
      setMode('empty')
      setSelectedRemote('')
      setBackupFile(null)
      setOverwrite(false)
      setError(null)
    }
    onOpenChange(newOpen)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle>Create New Project</DialogTitle>
          <DialogDescription>
            Create a new Brightway project from scratch, install from remote, or restore from a backup.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Mode Selection */}
          <div className="space-y-3">
            <Label>Creation Method</Label>
            <div className="grid grid-cols-3 gap-2">
              <Button
                type="button"
                variant={mode === 'empty' ? 'default' : 'outline'}
                className="flex flex-col h-auto py-3 gap-1"
                onClick={() => setMode('empty')}
                disabled={isLoading}
              >
                <FolderPlus className="h-5 w-5" />
                <span className="text-xs">Empty</span>
              </Button>
              <Button
                type="button"
                variant={mode === 'remote' ? 'default' : 'outline'}
                className="flex flex-col h-auto py-3 gap-1"
                onClick={() => setMode('remote')}
                disabled={isLoading}
              >
                <Cloud className="h-5 w-5" />
                <span className="text-xs">Remote</span>
              </Button>
              <Button
                type="button"
                variant={mode === 'restore' ? 'default' : 'outline'}
                className="flex flex-col h-auto py-3 gap-1"
                onClick={() => setMode('restore')}
                disabled={isLoading}
              >
                <FileArchive className="h-5 w-5" />
                <span className="text-xs">Restore</span>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {mode === 'empty' && 'Create an empty project'}
              {mode === 'remote' && 'Install a project with biosphere flows and LCIA methods'}
              {mode === 'restore' && 'Restore a project from a backup file (.tar.gz)'}
            </p>
          </div>

          {/* Project Name */}
          <div className="space-y-2">
            <Label htmlFor="project-name">
              Project Name {mode === 'restore' && '(Optional)'}
            </Label>
            <Input
              id="project-name"
              placeholder={
                mode === 'restore'
                  ? 'Leave empty to use original name'
                  : 'my-new-project'
              }
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              disabled={isLoading}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isLoading) {
                  handleCreate()
                }
              }}
            />
            <p className="text-xs text-muted-foreground">
              {mode === 'restore'
                ? 'Optionally provide a new name for the restored project'
                : 'Use lowercase letters, numbers, hyphens, and underscores'}
            </p>
          </div>

          {/* Remote Project Selection */}
          {mode === 'remote' && (
            <div className="space-y-2">
              <Label htmlFor="remote-project">Remote Project</Label>
              {isLoadingRemote ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading available projects...
                </div>
              ) : remoteProjects.length > 0 ? (
                <>
                  <Select value={selectedRemote} onValueChange={setSelectedRemote} disabled={isLoading}>
                    <SelectTrigger id="remote-project">
                      <SelectValue placeholder="Select a remote project" />
                    </SelectTrigger>
                    <SelectContent>
                      {remoteProjects.map((project) => (
                        <SelectItem key={project.name} value={project.name}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Remote projects include biosphere flows and LCIA methods for LCA calculations
                  </p>
                </>
              ) : (
                <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded p-3">
                  No remote projects available. You can still create an empty project.
                </p>
              )}
            </div>
          )}

          {/* Restore Section */}
          {mode === 'restore' && (
            <div className="space-y-4">
              {/* File Upload */}
              <div className="space-y-2">
                <Label htmlFor="backup-file">Backup File</Label>
                <div className="flex flex-col gap-2">
                  <Input
                    id="backup-file"
                    type="file"
                    accept=".tar.gz"
                    disabled={isLoading}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        setBackupFile(file)
                        setError(null)
                      }
                    }}
                  />
                  {backupFile && (
                    <p className="text-xs text-green-600">
                      Selected: {backupFile.name} ({(backupFile.size / 1024 / 1024).toFixed(2)} MB)
                    </p>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  Select a .tar.gz backup file created with the backup feature
                </p>
              </div>

              {/* Overwrite Option */}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="overwrite"
                  checked={overwrite}
                  onCheckedChange={(checked) => setOverwrite(checked === true)}
                  disabled={isLoading}
                />
                <Label
                  htmlFor="overwrite"
                  className="text-sm font-normal cursor-pointer"
                >
                  Overwrite existing project if name already exists
                </Label>
              </div>
            </div>
          )}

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
            disabled={
              isLoading ||
              (mode === 'restore' ? !backupFile : !projectName.trim())
            }
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {mode === 'restore' ? 'Restoring...' : 'Creating...'}
              </>
            ) : (
              mode === 'restore' ? 'Restore Project' : 'Create Project'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
