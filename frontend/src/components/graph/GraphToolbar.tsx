/**
 * Graph Toolbar Component
 *
 * Floating toolbar for graph operations: Open, Add, Display
 */
import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { FolderOpen, Plus, Settings2 } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'

interface GraphToolbarProps {
  onOpenClick?: () => void
  onAddClick?: () => void
  onDisplayClick?: () => void
  openSheetContent?: React.ReactNode
  addSheetContent?: React.ReactNode
  displaySheetContent?: React.ReactNode
  onOpenSheetChange?: (open: boolean) => void
  onAddSheetChange?: (open: boolean) => void
  openSheetOpen?: boolean  // Controlled state for open sheet
  addSheetOpen?: boolean   // Controlled state for add sheet
  className?: string
}

export function GraphToolbar({
  onOpenClick,
  onAddClick,
  onDisplayClick,
  openSheetContent,
  addSheetContent,
  displaySheetContent,
  onOpenSheetChange,
  onAddSheetChange,
  openSheetOpen,
  addSheetOpen,
  className,
}: GraphToolbarProps) {
  const [openPopover, setOpenPopover] = useState(false)
  const [addPopover, setAddPopover] = useState(false)
  const [displayPopover, setDisplayPopover] = useState(false)

  // Sync internal state with controlled state from parent
  useEffect(() => {
    if (openSheetOpen !== undefined) {
      setOpenPopover(openSheetOpen)
    }
  }, [openSheetOpen])

  useEffect(() => {
    if (addSheetOpen !== undefined) {
      setAddPopover(addSheetOpen)
    }
  }, [addSheetOpen])

  // Handle open popover state changes
  const handleOpenPopoverChange = (open: boolean) => {
    setOpenPopover(open)
    onOpenSheetChange?.(open)
  }

  // Handle add popover state changes
  const handleAddPopoverChange = (open: boolean) => {
    setAddPopover(open)
    onAddSheetChange?.(open)
  }

  return (
    <>
      {/* Floating Toolbar */}
      <div
        className={cn(
          'absolute top-2 left-2 z-40 flex gap-2 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 p-2 rounded-lg border shadow-lg',
          className
        )}
      >
        {/* Open Popover */}
        <Popover open={openPopover} onOpenChange={handleOpenPopoverChange}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                handleOpenPopoverChange(!openPopover)
                onOpenClick?.()
              }}
              data-testid="toolbar-open-button"
              title="Open Activity"
            >
              <FolderOpen className="h-4 w-4 mr-1" />
              Open
            </Button>
          </PopoverTrigger>
          <PopoverContent
            className="w-[400px] p-4"
            align="start"
            side="bottom"
          >
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Open Activity</h4>
              <p className="text-xs text-muted-foreground">
                Select an activity to display as the center of the graph
              </p>
              <div className="mt-4">{openSheetContent}</div>
            </div>
          </PopoverContent>
        </Popover>

        {/* Add Popover */}
        <Popover open={addPopover} onOpenChange={handleAddPopoverChange}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                handleAddPopoverChange(!addPopover)
                onAddClick?.()
              }}
              data-testid="toolbar-add-button"
              title="Add Activity to Graph"
            >
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </PopoverTrigger>
          <PopoverContent
            className="w-[400px] p-4"
            align="start"
            side="bottom"
          >
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Add Activity to Graph</h4>
              <p className="text-xs text-muted-foreground">
                Add an existing activity to the current graph
              </p>
              <div className="mt-4">{addSheetContent}</div>
            </div>
          </PopoverContent>
        </Popover>

        {/* Display Popover */}
        <Popover open={displayPopover} onOpenChange={setDisplayPopover}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDisplayPopover(!displayPopover)
                onDisplayClick?.()
              }}
              data-testid="toolbar-display-button"
              title="Display Settings"
            >
              <Settings2 className="h-4 w-4 mr-1" />
              Display
            </Button>
          </PopoverTrigger>
          <PopoverContent
            className="w-[350px] p-4"
            align="start"
            side="bottom"
          >
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Display Settings</h4>
              <p className="text-xs text-muted-foreground">
                Adjust graph visualization depth and layout
              </p>
              <div className="mt-4">{displaySheetContent}</div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </>
  )
}
