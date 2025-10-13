/**
 * Main Layout Component with Sidebar Navigation
 *
 * Vanilla shadcn/ui sidebar pattern from eaternity-dashboard
 */

import { Link, useLocation, Outlet } from 'react-router-dom'
import { ChevronRight, Database, Calculator, FileText, LayoutGrid } from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'

export function MainLayout() {
  const location = useLocation()

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <Sidebar>
          <SidebarHeader>
            <div className="px-4 py-4">
              <h1 className="text-lg font-bold">Activity Browser</h1>
              <p className="text-sm text-muted-foreground">Brightway LCA</p>
            </div>
          </SidebarHeader>

          <SidebarContent className="flex flex-col gap-4 py-2">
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
                      <SidebarMenuButton
                        tooltip="Activity Browser"
                      >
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
                              <SidebarMenuBadge
                                className="bg-blue-500 text-white hover:bg-blue-600 ml-auto"
                              >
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
                              <SidebarMenuBadge
                                className="bg-green-500 text-white hover:bg-green-600 ml-auto"
                              >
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
                              <SidebarMenuBadge
                                className="bg-purple-500 text-white hover:bg-purple-600 ml-auto"
                              >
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
                      <SidebarMenuButton
                        tooltip="LCA Calculator"
                      >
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
            <div className="px-4 py-2 text-xs text-muted-foreground">
              Brightway Activity Browser
            </div>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 overflow-y-auto">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-background px-4 sm:px-6">
            <SidebarTrigger />
            <div className="w-full flex-1">
              <h2 className="text-lg font-semibold capitalize">
                {location.pathname === '/' ? 'Home' : location.pathname.split('/').filter(Boolean).join(' / ')}
              </h2>
            </div>
          </header>
          <div className="p-6">
            <Outlet />
          </div>
        </main>
      </div>
    </SidebarProvider>
  )
}
