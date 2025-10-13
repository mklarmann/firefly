/**
 * Main Layout Component with Sidebar Navigation
 *
 * Uses sidebar-16 pattern with fixed header and sidebar below
 * Proper hierarchy: SidebarProvider > Header + (Sidebar + Content)
 */

import { useEffect } from 'react'
import { Link, useLocation, Outlet } from 'react-router-dom'
import { ChevronRight, Database, Calculator, FileText, LayoutGrid, Folder } from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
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
import { SearchForm } from '@/components/SearchForm'
import { useAppStore } from '@/stores/appStore'
import { SearchProvider, useSearch } from '@/contexts/SearchContext'

export function MainLayout() {
  const location = useLocation()
  const { projects, currentProject, fetchProjects, switchProject } = useAppStore()

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  const handleProjectSwitch = async (projectName: string) => {
    if (projectName === currentProject?.name) return
    await switchProject(projectName)
  }

  return (
    <SearchProvider>
      <MainLayoutContent
        projects={projects}
        currentProject={currentProject}
        handleProjectSwitch={handleProjectSwitch}
      />
    </SearchProvider>
  )
}

interface MainLayoutContentProps {
  projects: any[]
  currentProject: any
  handleProjectSwitch: (projectName: string) => Promise<void>
}

function MainLayoutContent({ projects, currentProject, handleProjectSwitch }: MainLayoutContentProps) {
  const location = useLocation()
  const { searchQuery, setSearchQuery } = useSearch()

  // Generate breadcrumb text from current path
  const pathSegments = location.pathname.split('/').filter(Boolean)
  const pageName = pathSegments.length > 0
    ? pathSegments.map(seg => seg.replace(/-/g, ' ')).join(' / ')
    : 'Home'

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full flex-col">
        <div className="flex flex-1 overflow-hidden">
          <Sidebar>
            <SidebarHeader>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton size="lg" asChild>
                    <Link to="/">
                      <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                        <Database className="size-4" />
                      </div>
                      <div className="grid flex-1 text-left text-sm leading-tight">
                        <span className="truncate font-semibold">Activity Browser</span>
                        <span className="truncate text-xs">Brightway</span>
                      </div>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
              {/* Navigation Section */}
              <SidebarGroup>
                <SidebarGroupLabel>Navigation</SidebarGroupLabel>
                <SidebarMenu>
                  {/* Projects Section */}
                  <Collapsible
                    asChild
                    defaultOpen={false}
                    className="group/collapsible"
                  >
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton tooltip="Projects">
                          <Folder className="h-4 w-4" />
                          <span>Projects</span>
                          <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          {projects.map((project) => (
                            <SidebarMenuSubItem key={project.name}>
                              <SidebarMenuSubButton
                                onClick={() => handleProjectSwitch(project.name)}
                                isActive={project.current}
                              >
                                <Folder className="h-4 w-4" />
                                <span className="truncate">{project.name}</span>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          ))}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>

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
                                <LayoutGrid className="h-4 w-4" />
                                <span>Browser v1</span>
                                <SidebarMenuBadge className="bg-blue-500 text-white hover:bg-blue-600 ml-auto">
                                  Current
                                </SidebarMenuBadge>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton
                              asChild
                              isActive={location.pathname === '/browser/v2'}
                            >
                              <Link to="/browser/v2">
                                <LayoutGrid className="h-4 w-4" />
                                <span>Browser v2</span>
                                <SidebarMenuBadge className="bg-green-500 text-white hover:bg-green-600 ml-auto">
                                  New
                                </SidebarMenuBadge>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton
                              asChild
                              isActive={location.pathname === '/browser/v3'}
                            >
                              <Link to="/browser/v3">
                                <LayoutGrid className="h-4 w-4" />
                                <span>Browser v3</span>
                                <SidebarMenuBadge className="bg-purple-500 text-white hover:bg-purple-600 ml-auto">
                                  Beta
                                </SidebarMenuBadge>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>

                  {/* LCA Calculator Section */}
                  <Collapsible
                    asChild
                    defaultOpen={false}
                    className="group/collapsible"
                  >
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton tooltip="LCA Calculator">
                          <Calculator className="h-4 w-4" />
                          <span>LCA Calculator</span>
                          <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <SidebarMenuSub>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton
                              asChild
                              isActive={location.pathname === '/calculator/simple'}
                            >
                              <Link to="/calculator/simple">
                                <Calculator className="h-4 w-4" />
                                <span>Simple Calculator</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                          <SidebarMenuSubItem>
                            <SidebarMenuSubButton
                              asChild
                              isActive={location.pathname === '/calculator/batch'}
                            >
                              <Link to="/calculator/batch">
                                <Calculator className="h-4 w-4" />
                                <span>Batch Calculator</span>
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
                </SidebarMenu>
              </SidebarGroup>
            </SidebarContent>

            <SidebarFooter>
              <div className="px-4 py-2 text-xs text-muted-foreground space-y-1 group-data-[collapsible=icon]:hidden">
                <div>Brightway Activity Browser</div>
                <div>{projects.length} project{projects.length !== 1 ? 's' : ''}</div>
                {currentProject && <div className="font-medium text-foreground">Current: {currentProject.name}</div>}
              </div>
            </SidebarFooter>
            <SidebarRail />
          </Sidebar>

          <main className="flex-1 overflow-y-auto">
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
                <SearchForm
                  value={searchQuery}
                  onValueChange={setSearchQuery}
                />
              </div>
            </header>
            <div className="h-[calc(100dvh-56px)] overflow-y-auto p-4 md:px-8">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  )
}
