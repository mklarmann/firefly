/**
 * Main Application Layout with Sidebar and Top Bar
 *
 * Uses shadcn/ui Sidebar component for navigation
 */

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { Input } from '@/components/ui/input'
import { Search, Database, Folder } from 'lucide-react'
import type { Project } from '@/types/api'

interface AppLayoutProps {
  projects: Project[]
  currentProject: string | null
  onProjectSwitch: (projectName: string) => void
  searchQuery: string
  onSearchChange: (query: string) => void
  children: React.ReactNode
}

export function AppLayout({
  projects,
  currentProject,
  onProjectSwitch,
  searchQuery,
  onSearchChange,
  children,
}: AppLayoutProps) {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        {/* Sidebar */}
        <Sidebar>
          <SidebarHeader className="border-b border-border p-4">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              <h1 className="text-lg font-semibold">Activity Browser</h1>
            </div>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Projects</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {projects.map((project) => (
                    <SidebarMenuItem key={project.name}>
                      <SidebarMenuButton
                        onClick={() => onProjectSwitch(project.name)}
                        isActive={project.is_current}
                        tooltip={project.name}
                      >
                        <Folder className="h-4 w-4" />
                        <span className="truncate">{project.name}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-border p-4">
            <div className="text-xs text-muted-foreground">
              {projects.length} projects
            </div>
          </SidebarFooter>
        </Sidebar>

        {/* Main Content */}
        <div className="flex flex-1 flex-col">
          {/* Top Bar */}
          <header className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b border-border bg-background px-4">
            <SidebarTrigger />

            {/* Search Bar */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search activities..."
                className="pl-8 w-full"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                data-testid="global-search"
              />
            </div>

            {/* Current Project Indicator */}
            {currentProject && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Folder className="h-4 w-4" />
                <span className="hidden md:inline">{currentProject}</span>
              </div>
            )}
          </header>

          {/* Main Content Area */}
          <main className="flex-1 p-6">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  )
}
