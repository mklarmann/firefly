/**
 * Project Permissions Management Page
 *
 * Allows project owners to:
 * - View all users with access to the project
 * - Add new users with specific permissions
 * - Change user permissions
 * - Remove users from the project
 */

import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '@/services/api'
import { useAppStore } from '@/stores/appStore'
import {
  type UserPermissionInfo,
  type UserSearchResult,
  type PermissionGrantRequest,
} from '@/types/api'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Shield, UserPlus, Trash2, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'

export function ProjectPermissions() {
  const { projectName } = useParams<{ projectName: string }>()
  const navigate = useNavigate()
  const currentProject = useAppStore((state) => state.currentProject)
  const [users, setUsers] = useState<UserPermissionInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Add user dialog state
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([])
  const [selectedUser, setSelectedUser] = useState<UserSearchResult | null>(null)
  const [selectedPermission, setSelectedPermission] = useState<'read' | 'write' | 'owner'>('read')
  const [addingUser, setAddingUser] = useState(false)

  const effectiveProjectName = projectName || currentProject?.name

  const loadPermissions = useCallback(async () => {
    if (!effectiveProjectName) return

    setLoading(true)
    setError(null)

    try {
      const response = await api.getProjectPermissions(effectiveProjectName)
      setUsers(response.users)
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string }; status?: number }; message?: string }
      const errorMsg = error.response?.data?.detail || error.message || 'Failed to load permissions'
      setError(errorMsg)

      if (error.response?.status === 403) {
        toast.error('Access denied: Only project owners can view permissions')
        navigate(-1) // Go back
      }
    } finally {
      setLoading(false)
    }
  }, [effectiveProjectName, navigate])

  useEffect(() => {
    if (effectiveProjectName) {
      loadPermissions()
    }
  }, [effectiveProjectName, loadPermissions])

  const searchUsers = async (query: string) => {
    if (query.length < 2) {
      setSearchResults([])
      return
    }

    try {
      const response = await api.searchUsers(query)
      setSearchResults(response.users)
    } catch (err: unknown) {
      console.error('Failed to search users:', err)
      toast.error('Failed to search users')
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery) {
        searchUsers(searchQuery)
      } else {
        setSearchResults([])
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery])

  const handleAddUser = async () => {
    if (!selectedUser || !effectiveProjectName) return

    setAddingUser(true)

    try {
      const request: PermissionGrantRequest = {
        user_id: selectedUser.id,
        permission: selectedPermission,
      }

      await api.grantPermission(effectiveProjectName, request)
      toast.success(`Granted ${selectedPermission} permission to ${selectedUser.username}`)

      // Reset and reload
      setAddDialogOpen(false)
      setSelectedUser(null)
      setSearchQuery('')
      setSearchResults([])
      loadPermissions()
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } }; message?: string }
      const errorMsg = error.response?.data?.detail || error.message || 'Failed to grant permission'
      toast.error(errorMsg)
    } finally {
      setAddingUser(false)
    }
  }

  const handleChangePermission = async (userId: number, newPermission: 'read' | 'write' | 'owner') => {
    if (!effectiveProjectName) return

    try {
      const request: PermissionGrantRequest = {
        user_id: userId,
        permission: newPermission,
      }

      await api.grantPermission(effectiveProjectName, request)
      toast.success(`Permission updated to ${newPermission}`)
      loadPermissions()
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } }; message?: string }
      const errorMsg = error.response?.data?.detail || error.message || 'Failed to update permission'
      toast.error(errorMsg)
    }
  }

  const handleRemoveUser = async (userId: number, username: string) => {
    if (!effectiveProjectName) return

    if (!confirm(`Are you sure you want to remove ${username} from this project?`)) {
      return
    }

    try {
      await api.revokePermission(effectiveProjectName, userId)
      toast.success(`Removed ${username} from project`)
      loadPermissions()
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } }; message?: string }
      const errorMsg = error.response?.data?.detail || error.message || 'Failed to remove user'
      toast.error(errorMsg)
    }
  }

  const getPermissionBadgeVariant = (permission: string) => {
    switch (permission) {
      case 'owner':
        return 'default'
      case 'write':
        return 'secondary'
      case 'read':
        return 'outline'
      default:
        return 'outline'
    }
  }

  if (!effectiveProjectName) {
    return (
      <div className="container mx-auto py-8">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            No project selected. Please select a project first.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="container mx-auto py-8">
        <div className="flex items-center justify-center">
          <p className="text-muted-foreground">Loading permissions...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container mx-auto py-8">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Shield className="h-8 w-8" />
            Project Permissions
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage user access for project: <span className="font-semibold">{effectiveProjectName}</span>
          </p>
        </div>

        {/* Add User Button */}
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="add-user-button">
              <UserPlus className="h-4 w-4 mr-2" />
              Add User
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add User to Project</DialogTitle>
              <DialogDescription>
                Search for a user and grant them access to this project
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {/* User Search */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Search Users</label>
                <Command className="border">
                  <CommandInput
                    placeholder="Search by username or email..."
                    value={searchQuery}
                    onValueChange={setSearchQuery}
                  />
                  <CommandList>
                    <CommandEmpty>
                      {searchQuery.length < 2
                        ? 'Type at least 2 characters to search'
                        : 'No users found'}
                    </CommandEmpty>
                    <CommandGroup>
                      {searchResults.map((user) => (
                        <CommandItem
                          key={user.id}
                          value={user.username}
                          onSelect={() => {
                            setSelectedUser(user)
                            setSearchQuery('')
                          }}
                          data-testid={`user-search-result-${user.id}`}
                        >
                          <div>
                            <p className="font-medium">{user.username}</p>
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </div>

              {/* Selected User */}
              {selectedUser && (
                <Alert>
                  <AlertDescription>
                    <strong>Selected:</strong> {selectedUser.username}
                  </AlertDescription>
                </Alert>
              )}

              {/* Permission Level */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Permission Level</label>
                <Select
                  value={selectedPermission}
                  onValueChange={(value: 'read' | 'write' | 'owner') =>
                    setSelectedPermission(value)
                  }
                >
                  <SelectTrigger data-testid="permission-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="read">Read - View only access</SelectItem>
                    <SelectItem value="write">Write - Can modify data</SelectItem>
                    <SelectItem value="owner">Owner - Full control</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setAddDialogOpen(false)
                  setSelectedUser(null)
                  setSearchQuery('')
                }}
                disabled={addingUser}
              >
                Cancel
              </Button>
              <Button
                onClick={handleAddUser}
                disabled={!selectedUser || addingUser}
                data-testid="confirm-add-user-button"
              >
                {addingUser ? 'Adding...' : 'Add User'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Users Table */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Username</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Permission</TableHead>
              <TableHead>Granted At</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-muted-foreground">
                  No users found
                </TableCell>
              </TableRow>
            ) : (
              users.map((user) => (
                <TableRow key={user.id} data-testid={`user-row-${user.id}`}>
                  <TableCell className="font-medium">{user.username}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <Select
                      value={user.permission}
                      onValueChange={(value: 'read' | 'write' | 'owner') =>
                        handleChangePermission(user.id, value)
                      }
                      data-testid={`permission-select-${user.id}`}
                    >
                      <SelectTrigger className="w-32">
                        <Badge variant={getPermissionBadgeVariant(user.permission)}>
                          {user.permission}
                        </Badge>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="read">Read</SelectItem>
                        <SelectItem value="write">Write</SelectItem>
                        <SelectItem value="owner">Owner</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(user.granted_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveUser(user.id, user.username)}
                      data-testid={`remove-user-button-${user.id}`}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Info Box */}
      <Alert className="mt-6">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          <strong>Permission Levels:</strong>
          <ul className="mt-2 ml-4 list-disc space-y-1">
            <li><strong>Read:</strong> Can view project data but cannot make changes</li>
            <li><strong>Write:</strong> Can view and modify project data</li>
            <li><strong>Owner:</strong> Full access including permission management</li>
          </ul>
        </AlertDescription>
      </Alert>
    </div>
  )
}
