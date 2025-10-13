import { SidebarIcon } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { useSidebar } from '@/components/ui/sidebar'
import { SearchForm } from '@/components/SearchForm'

interface SiteHeaderProps {
  searchQuery?: string
  onSearchChange?: (query: string) => void
}

export function SiteHeader({ searchQuery, onSearchChange }: SiteHeaderProps) {
  const { toggleSidebar } = useSidebar()
  const location = useLocation()

  // Generate breadcrumb text from current path
  const pathSegments = location.pathname.split('/').filter(Boolean)
  const pageName = pathSegments.length > 0
    ? pathSegments.map(seg => seg.replace(/-/g, ' ')).join(' / ')
    : 'Home'

  return (
    <header className="flex sticky top-0 z-50 w-full items-center border-b bg-background">
      <div className="flex h-[--header-height] w-full items-center gap-2 px-4">
        <Button
          className="h-8 w-8"
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
        >
          <SidebarIcon />
        </Button>
        <Separator orientation="vertical" className="mr-2 h-4" />
        <Breadcrumb className="hidden sm:block">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage className="capitalize">{pageName}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {onSearchChange && (
          <SearchForm
            className="ml-auto"
            value={searchQuery}
            onValueChange={onSearchChange}
          />
        )}
      </div>
    </header>
  )
}
