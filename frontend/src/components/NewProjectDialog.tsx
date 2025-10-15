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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { api } from '@/services/api'
import type { RemoteProject } from '@/types/api'
import { Loader2, FolderPlus, Cloud, Upload } from 'lucide-react'

interface NewProjectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onProjectCreated: () => void
}

type CreationMode = 'empty' | 'remote' | 'upload'

export function NewProjectDialog({ open, onOpenChange, onProjectCreated }: NewProjectDialogProps) {
  const [mode, setMode] = useState<CreationMode>('empty')
  const [projectName, setProjectName] = useState('')
  const [remoteProjects, setRemoteProjects] = useState<RemoteProject[]>([])
  const [selectedRemote, setSelectedRemote] = useState<string>('')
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
    if (!projectName.trim()) {
      setError('Please enter a project name')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const data = {
        name: projectName.trim(),
        remote_seed: mode === 'remote' ? selectedRemote : undefined,
      }

      await api.createProject(data)

      // Close dialog and notify parent
      onOpenChange(false)
      onProjectCreated()

      // Reset form
      setProjectName('')
      setMode('empty')
      setSelectedRemote('')
    } catch (err: unknown) {
      console.error('Failed to create project:', err)
      const error = err as { response?: { data?: { detail?: string } }; message?: string }
      setError(error.response?.data?.detail || error.message || 'Failed to create project')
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
            Create a new Brightway project from scratch, install from remote, or upload an existing project.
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
                variant={mode === 'upload' ? 'default' : 'outline'}
                className="flex flex-col h-auto py-3 gap-1"
                onClick={() => setMode('upload')}
                disabled={true}
                title="Upload functionality coming soon"
              >
                <Upload className="h-5 w-5" />
                <span className="text-xs">Upload</span>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {mode === 'empty' && 'Create an empty project'}
              {mode === 'remote' && 'Install a project with biosphere flows and LCIA methods'}
              {mode === 'upload' && 'Upload functionality coming soon'}
            </p>
          </div>

          {/* Project Name */}
          <div className="space-y-2">
            <Label htmlFor="project-name">Project Name</Label>
            <Input
              id="project-name"
              placeholder="my-new-project"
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
              Use lowercase letters, numbers, hyphens, and underscores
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

          {/* Upload Section (Coming Soon) */}
          {mode === 'upload' && (
            <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-6">
              <div className="text-center">
                <Upload className="h-8 w-8 mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-600 mb-1">Upload Functionality</p>
                <p className="text-xs text-gray-500">
                  Upload an existing Brightway project archive (.bw2package or .zip)
                </p>
                <p className="text-xs text-amber-600 mt-2">Coming soon in a future update</p>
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
            disabled={isLoading || !projectName.trim() || mode === 'upload'}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              'Create Project'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
