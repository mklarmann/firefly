/**
 * Main Layout Component with Sidebar Navigation
 *
 * Uses sidebar-16 pattern with fixed header and sidebar below
 * Proper hierarchy: SidebarProvider > Header + (Sidebar + Content)
 */

import { useEffect, useState } from 'react'
import { Link, useLocation, Outlet } from 'react-router-dom'
import { ChevronRight, Database, FileText, LayoutGrid, Folder, Check, ChevronsUpDown, Network, LogOut, User, Target, Shield, Plus, Download, List, Loader2, OctagonXIcon } from 'lucide-react'
import { NewProjectDialog } from '@/components/NewProjectDialog'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/stores/appStore'
import { useAuthStore } from '@/stores/authStore'
import { useUI } from '@/contexts/UIContext'
import type { Project } from '@/types/api'
import { api } from '@/services/api'
import { toast } from 'sonner'

export function MainLayout() {
  const { projects, currentProject, fetchProjects, switchProject } = useAppStore()

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  const handleProjectSwitch = async (projectName: string) => {
    if (projectName === currentProject?.name) return
    await switchProject(projectName)
  }

  return (
    <MainLayoutContent
      projects={projects}
      currentProject={currentProject}
      handleProjectSwitch={handleProjectSwitch}
    />
  )
}

interface MainLayoutContentProps {
  projects: Project[]
  currentProject: Project | null
  handleProjectSwitch: (projectName: string) => Promise<void>
}

function MainLayoutContent({ projects, currentProject, handleProjectSwitch }: MainLayoutContentProps) {
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const { toggleUI } = useUI()
  const { fetchProjects } = useAppStore()
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false)
  const [newProjectDialogOpen, setNewProjectDialogOpen] = useState(false)
  const [isBackingUp, setIsBackingUp] = useState(false)
  const [backupError, setBackupError] = useState<string | null>(null)

  const handleProjectSelect = (projectName: string) => {
    handleProjectSwitch(projectName)
    setProjectDropdownOpen(false)
  }

  const handleProjectCreated = async () => {
    // Refresh the project list after creating a new project
    await fetchProjects()
  }

  const handleBackupProject = async () => {
    if (!currentProject) return

    setIsBackingUp(true)
    setBackupError(null)
    try {
      // Download the backup file directly
      const blob = await api.downloadBackup(currentProject.name)

      // Create a download link and trigger it
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${currentProject.name}_backup_${new Date().toISOString().split('T')[0]}.tar.gz`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      // Show success message
      toast.success('Backup downloaded successfully')
      setIsBackingUp(false)
    } catch (error: unknown) {
      console.error('Failed to backup project:', error)

      // Determine error type and show appropriate message
      let errorMessage = 'An unexpected error occurred while creating the backup.'

      // Type guard for axios errors
      const axiosError = error as {
        code?: string
        message?: string
        response?: { status?: number; data?: { detail?: string } }
      }

      if (
        axiosError.code === 'ECONNABORTED' ||
        axiosError.message?.includes('timeout')
      ) {
        errorMessage =
          'Backup operation timed out. Your project may be too large or the server is slow to respond. Please try again later.'
      } else if (axiosError.response?.status === 500) {
        errorMessage =
          'Server error occurred while creating the backup. Please check the server logs for more details.'
      } else if (axiosError.response?.status === 404) {
        errorMessage =
          'Project not found. Please ensure the project exists and try again.'
      } else if (axiosError.response?.data?.detail) {
        errorMessage = axiosError.response.data.detail
      } else if (axiosError.message) {
        errorMessage = axiosError.message
      }

      // Set error state and show toast
      setBackupError(errorMessage)
      toast.error('Backup failed', {
        description: errorMessage,
        duration: 10000, // Show for 10 seconds
      })

      // Keep dialog open to show error
    }
  }

  const handleCloseBackupDialog = () => {
    setIsBackingUp(false)
    setBackupError(null)
  }

  // Generate breadcrumb text from current path
  const pathSegments = location.pathname.split('/').filter(Boolean)
  const pageName = pathSegments.length > 0
    ? pathSegments.map(seg => seg.replace(/-/g, ' ')).join(' / ')
    : 'Home'

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" asChild>
                <Link to="/">
                  <img
                    src="/firefly-3.webp"
                    alt="Brightway Firefly Logo"
                    className="size-8 rounded-lg"
                  />
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">Brightway Firefly</span>
                    <span className="truncate text-xs">LCA Navigator</span>
                  </div>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          {/* Projects Section */}
          <SidebarGroup>
            <SidebarGroupLabel>Project</SidebarGroupLabel>
            <div className="px-2 space-y-2">
                  <Popover open={projectDropdownOpen} onOpenChange={setProjectDropdownOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={projectDropdownOpen}
                        className="w-full justify-between"
                        data-testid="project-select-button"
                      >
                        {currentProject ? (
                          <span className="truncate flex items-center gap-2">
                            <Folder className="h-4 w-4" />
                            {currentProject.name}
                          </span>
                        ) : (
                          <span className="flex items-center gap-2">
                            <Folder className="h-4 w-4" />
                            Select project...
                          </span>
                        )}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[240px] p-0" align="start">
                      <Command>
                        <CommandInput placeholder="Search projects..." />
                        <CommandList>
                          <CommandEmpty>No projects found.</CommandEmpty>
                          <CommandGroup>
                            {projects.map((project) => (
                              <CommandItem
                                key={project.name}
                                value={project.name}
                                onSelect={() => handleProjectSelect(project.name)}
                                data-testid={`project-option-${project.name}`}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    project.current ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                <Folder className="mr-2 h-4 w-4" />
                                <span className="truncate">{project.name}</span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => setNewProjectDialogOpen(true)}
                    data-testid="new-project-button"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    New Project
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={handleBackupProject}
                    disabled={!currentProject || isBackingUp}
                    data-testid="backup-project-button"
                  >
                    <Download className="mr-2 h-4 w-4" />
                    {isBackingUp ? 'Backing up...' : 'Backup Project'}
                  </Button>
                </div>
              </SidebarGroup>

              {/* Navigation Section */}
              <SidebarGroup>
                <SidebarGroupLabel>Navigation</SidebarGroupLabel>
                <SidebarMenu>

                  {/* Activity Browser Section */}
                  <Collapsible
                    asChild
                    defaultOpen={true}
                    className="group/collapsible"
                  >
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton tooltip="Activity Browser">
                          <Database className="h-4 w-4" />
                          <span>Activity Browser</span>
                          <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton
                              asChild
                              isActive={location.pathname === '/browser/v1'}
                            >
                              <Link to="/browser/v1">
                                <List className="h-4 w-4" />
                                <span>Activities</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton
                              asChild
                              isActive={location.pathname === '/graph'}
                            >
                              <Link to="/graph">
                                <LayoutGrid className="h-4 w-4" />
                                <span>Graph Browser</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton
                              asChild
                              isActive={location.pathname === '/browser/v4'}
                            >
                              <Link to="/browser/v4">
                                <Network className="h-4 w-4" />
                                <span>Composer</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>

                  {/* Documentation */}
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      tooltip="Documentation"
                      isActive={location.pathname === '/docs'}
                    >
                      <Link to="/docs">
                        <FileText className="h-4 w-4" />
                        <span>Documentation</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>

                  {/* Project Permissions - Only for project owners */}
                  {currentProject?.permission === 'owner' && (
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        asChild
                        tooltip="Project Permissions"
                        isActive={location.pathname.startsWith('/permissions')}
                      >
                        <Link to={`/permissions/${currentProject.name}`} data-testid="permissions-link">
                          <Shield className="h-4 w-4" />
                          <span>Project Permissions</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )}
                </SidebarMenu>
              </SidebarGroup>
            </SidebarContent>

        <SidebarFooter>
          <div className="px-4 py-2 text-xs text-muted-foreground space-y-1 group-data-[collapsible=icon]:hidden">
            <div>Brightway Firefly</div>
            <div>{projects.length} project{projects.length !== 1 ? 's' : ''}</div>
            {currentProject && <div className="font-medium text-foreground">Current: {currentProject.name}</div>}
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-background px-4 sm:px-6">
          <SidebarTrigger />
          <div className="w-full flex-1">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbPage className="capitalize">{pageName}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="flex items-center gap-2">
                {/* Search is now local to BrowserV1 page, not in top bar */}
                {/* <SearchForm
                  value={searchQuery}
                  onValueChange={setSearchQuery}
                /> */}

                {/* UI Switcher Button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleUI}
                  data-testid="ui-switcher-button"
                  title="Switch to Classic UI"
                  className="border-blue-200 hover:bg-blue-50 hover:border-blue-300"
                >
                  <Target className="h-4 w-4 text-blue-600" />
                  <span className="hidden sm:inline ml-2 text-blue-700">Classic UI</span>
                </Button>

                {user && (
                  <div className="flex items-center gap-2 pl-2 border-l">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <User className="h-4 w-4" />
                      <span className="hidden sm:inline">{user.username}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={logout}
                      data-testid="logout-button"
                      title="Logout"
                    >
                      <LogOut className="h-4 w-4" />
                      <span className="hidden sm:inline ml-2">Logout</span>
                    </Button>
                  </div>
                )}
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-4 md:px-8">
          <Outlet />
        </div>
      </SidebarInset>

      {/* New Project Dialog */}
      <NewProjectDialog
        open={newProjectDialogOpen}
        onOpenChange={setNewProjectDialogOpen}
        onProjectCreated={handleProjectCreated}
      />

      {/* Backup Progress Dialog */}
      <Dialog open={isBackingUp} onOpenChange={backupError ? handleCloseBackupDialog : () => {}}>
        <DialogContent
          className="sm:max-w-md"
          onEscapeKeyDown={(e) => {
            if (!backupError) e.preventDefault()
          }}
          onPointerDownOutside={(e) => {
            if (!backupError) e.preventDefault()
          }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {backupError ? (
                <>
                  <OctagonXIcon className="h-5 w-5 text-destructive" />
                  Backup Failed
                </>
              ) : (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Backing Up Project
                </>
              )}
            </DialogTitle>
            <div className="space-y-2 pt-4">
              {backupError ? (
                <>
                  <DialogDescription className="text-destructive font-medium">
                    {backupError}
                  </DialogDescription>
                  <p className="text-sm text-muted-foreground">
                    Please check the error message above and try again. If the problem persists, contact your administrator.
                  </p>
                </>
              ) : (
                <>
                  <DialogDescription>
                    Creating backup of <span className="font-semibold">{currentProject?.name}</span>...
                  </DialogDescription>
                  <p className="text-sm text-muted-foreground">
                    This process may take up to 5 minutes for large projects. Your download will start momentarily once the backup is complete.
                  </p>
                  <p className="text-sm text-muted-foreground font-medium">
                    Please do not navigate away or close this window.
                  </p>
                </>
              )}
            </div>
          </DialogHeader>
          {backupError ? (
            <div className="flex justify-end gap-2 pt-4">
              <Button onClick={handleCloseBackupDialog} variant="outline">
                Close
              </Button>
              <Button onClick={handleBackupProject}>
                Try Again
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-12 w-12 animate-spin text-primary" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  )
}
