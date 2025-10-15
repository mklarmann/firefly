/**
 * Activity Detail Sheet Component (Side Panel)
 *
 * Features:
 * - Slides in from right side using shadcn Sheet component
 * - Resizable width with drag handle
 * - Contains three collapsible sections:
 *   1. Impact Assessment (with auto-calculation)
 *   2. Materials Flow (inputs/outputs)
 *   3. Metadata (activity properties)
 * - Scrollable content with ScrollArea
 * - Non-blocking side panel instead of full-screen modal
 */

import { useState, useRef, useEffect } from 'react'
import { ChevronRight, Info, FileText, GripVertical } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { ImpactAssessmentSection } from './ImpactAssessmentSection'
import { MaterialsFlowSection } from './MaterialsFlowSection'
import { api } from '@/services/api'
import type { ActivityDetail, Activity, ExchangeCreate } from '@/types/api'

interface ActivityDetailSheetProps {
  activity: ActivityDetail | null
  isOpen: boolean
  onClose: () => void
  onActivityUpdate?: (updated: ActivityDetail) => void
}

export function ActivityDetailSheet({
  activity,
  isOpen,
  onClose,
  onActivityUpdate
}: ActivityDetailSheetProps) {
  // Section collapse states
  const [impactCollapsed, setImpactCollapsed] = useState(false)
  const [materialsCollapsed, setMaterialsCollapsed] = useState(false)
  const [metadataCollapsed, setMetadataCollapsed] = useState(true)

  // Resize state - default to 2/3 of window width
  const [width, setWidth] = useState(() => {
    // Calculate 2/3 of window width, with min 600px and max 90% of window
    const twoThirdsWidth = Math.floor(window.innerWidth * (2 / 3))
    const minWidth = 600
    const maxWidth = window.innerWidth * 0.9
    return Math.max(minWidth, Math.min(twoThirdsWidth, maxWidth))
  })
  const [isResizing, setIsResizing] = useState(false)
  const resizeRef = useRef<HTMLDivElement>(null)
  const isUpdatingRef = useRef(false)

  // Keep track of the last valid activity to prevent flickering during updates
  // Use a state variable instead of ref to trigger re-renders
  const [displayActivity, setDisplayActivity] = useState<ActivityDetail | null>(null)

  useEffect(() => {
    console.log('[ActivityDetailSheet] activity prop changed:', activity ? activity.name : 'null')
    if (activity) {
      console.log('[ActivityDetailSheet] Updating displayActivity with new activity')
      setDisplayActivity(activity)
    }
  }, [activity])

  // Clear display activity when sheet closes
  useEffect(() => {
    if (!isOpen) {
      setDisplayActivity(null)
    }
  }, [isOpen])

  // Resize handlers
  const handleMouseDown = () => {
    setIsResizing(true)
  }

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return

      const newWidth = window.innerWidth - e.clientX
      // Min width: 400px, Max width: 90% of window
      const minWidth = 400
      const maxWidth = window.innerWidth * 0.9

      if (newWidth >= minWidth && newWidth <= maxWidth) {
        setWidth(newWidth)
      }
    }

    const handleMouseUp = () => {
      setIsResizing(false)
    }

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = 'ew-resize'
      document.body.style.userSelect = 'none'
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizing])

  // Exchange management handlers
  const handleAddExchange = async (exchange: ExchangeCreate) => {
    if (!activity) return

    try {
      const response = await api.addExchange(
        activity.database,
        activity.code,
        exchange.input_database,
        exchange.input_code,
        exchange.amount,
        exchange.type
      )
      if (onActivityUpdate) {
        onActivityUpdate(response.activity)
      }
    } catch (error) {
      console.error('Failed to add exchange:', error)
      throw error
    }
  }

  const handleDeleteExchange = async (inputDatabase: string, inputCode: string) => {
    if (!activity) return

    try {
      await api.deleteExchange(
        activity.database,
        activity.code,
        inputDatabase,
        inputCode
      )

      // Reload activity detail
      const updated = await api.getActivity(activity.database, activity.code)
      if (onActivityUpdate) {
        onActivityUpdate(updated)
      }
    } catch (error) {
      console.error('Failed to delete exchange:', error)
      throw error
    }
  }

  const handleUpdateExchange = async (inputDatabase: string, inputCode: string, amount: number) => {
    if (!activity) return

    console.log('[ActivityDetailSheet] handleUpdateExchange called', { inputDatabase, inputCode, amount })

    try {
      isUpdatingRef.current = true
      console.log('[ActivityDetailSheet] Calling API updateExchange')
      await api.updateExchange(
        activity.database,
        activity.code,
        inputDatabase,
        inputCode,
        amount
      )
      console.log('[ActivityDetailSheet] Update successful, reloading activity')

      // Reload the activity to get the updated data
      const updated = await api.getActivity(activity.database, activity.code)
      console.log('[ActivityDetailSheet] Reloaded activity:', updated.name)

      if (onActivityUpdate) {
        console.log('[ActivityDetailSheet] Calling onActivityUpdate with reloaded activity')
        onActivityUpdate(updated)
      }
    } catch (error) {
      console.error('[ActivityDetailSheet] Failed to update exchange:', error)
      throw error
    } finally {
      // Small delay to ensure state update completes
      setTimeout(() => {
        console.log('[ActivityDetailSheet] Clearing isUpdatingRef')
        isUpdatingRef.current = false
      }, 100)
    }
  }

  // Convert ActivityDetail to Activity for Impact Assessment (only if activity exists)
  const activityForLCA: Activity | null = displayActivity ? {
    key: displayActivity.key,
    name: displayActivity.name,
    code: displayActivity.code,
    unit: displayActivity.unit,
    location: displayActivity.location,
    database: displayActivity.database,
  } : null

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        console.log('[ActivityDetailSheet] Sheet onOpenChange called with:', open)
        // Do nothing - we only close via explicit X button click
        // This prevents auto-closing on any Radix Dialog events
      }}
      modal={false}
    >
      <SheetContent
        side="right"
        className="w-full p-0"
        style={{ maxWidth: `${width}px` }}
        hideCloseButton={true}
        onEscapeKeyDown={(e) => {
          // Prevent closing on Escape key
          e.preventDefault()
        }}
        onPointerDownOutside={(e) => {
          // Prevent closing when clicking outside
          e.preventDefault()
        }}
        onInteractOutside={(e) => {
          // Prevent closing on any outside interaction
          e.preventDefault()
        }}
      >
        {/* Custom Close Button - explicitly calls onClose */}
        <button
          onClick={() => {
            console.log('[ActivityDetailSheet] Close button clicked')
            onClose()
          }}
          className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 z-50"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 15 15"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4"
          >
            <path
              d="M11.7816 4.03157C12.0062 3.80702 12.0062 3.44295 11.7816 3.2184C11.5571 2.99385 11.193 2.99385 10.9685 3.2184L7.50005 6.68682L4.03164 3.2184C3.80708 2.99385 3.44301 2.99385 3.21846 3.2184C2.99391 3.44295 2.99391 3.80702 3.21846 4.03157L6.68688 7.49999L3.21846 10.9684C2.99391 11.193 2.99391 11.557 3.21846 11.7816C3.44301 12.0061 3.80708 12.0061 4.03164 11.7816L7.50005 8.31316L10.9685 11.7816C11.193 12.0061 11.5571 12.0061 11.7816 11.7816C12.0062 11.557 12.0062 11.193 11.7816 10.9684L8.31322 7.49999L11.7816 4.03157Z"
              fill="currentColor"
              fillRule="evenodd"
              clipRule="evenodd"
            />
          </svg>
          <span className="sr-only">Close</span>
        </button>

        {/* Resize Handle */}
        <div
          ref={resizeRef}
          onMouseDown={handleMouseDown}
          className={`absolute left-0 top-0 bottom-0 w-1 hover:w-2 cursor-ew-resize transition-all ${
            isResizing ? 'bg-primary w-2' : 'bg-border hover:bg-primary'
          }`}
          style={{ zIndex: 50 }}
        >
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0 hover:opacity-100 transition-opacity">
            <GripVertical className="h-6 w-6 text-primary" />
          </div>
        </div>

        <ScrollArea className="h-full">
          <div className="px-6 py-4 pl-8">
            {/* Show loading state if no activity */}
            {!displayActivity && (
              <div className="flex items-center justify-center h-full">
                <p className="text-muted-foreground">Loading activity details...</p>
              </div>
            )}

            {/* Show activity content when available */}
            {displayActivity && (
              <>
                {/* Header Section */}
                <SheetHeader className="mb-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <SheetTitle className="text-2xl mb-2">{displayActivity.name}</SheetTitle>
                      <SheetDescription className="text-base">
                        Activity details, environmental impacts, and material flows
                      </SheetDescription>
                    </div>
                  </div>

                  {/* Basic Info Cards */}
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <div className="bg-muted/30 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground mb-1">Database</p>
                      <p className="font-medium text-sm">{displayActivity.database}</p>
                    </div>
                    <div className="bg-muted/30 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground mb-1">Code</p>
                      <p className="font-medium text-sm font-mono">{displayActivity.code}</p>
                    </div>
                    <div className="bg-muted/30 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground mb-1">Location</p>
                      <p className="font-medium text-sm">{displayActivity.location || 'Global'}</p>
                    </div>
                    <div className="bg-muted/30 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground mb-1">Unit</p>
                      <p className="font-medium text-sm">{displayActivity.unit}</p>
                    </div>
                  </div>

                  {/* Comment if available */}
                  {displayActivity.comment && (
                    <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3 mt-3">
                      <div className="flex items-start gap-2">
                        <Info className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-blue-900 dark:text-blue-100">{displayActivity.comment}</p>
                      </div>
                    </div>
                  )}
                </SheetHeader>

                {/* Main Content Sections */}
                <div className="space-y-4">
                  {/* 1. Impact Assessment Section */}
                  {activityForLCA && (
                    <ImpactAssessmentSection
                      activity={activityForLCA}
                      isCollapsed={impactCollapsed}
                      onToggle={() => setImpactCollapsed(!impactCollapsed)}
                    />
                  )}

                  {/* 2. Materials Flow Section */}
                  <MaterialsFlowSection
                    key={`${displayActivity.database}-${displayActivity.code}-${JSON.stringify(displayActivity.exchanges)}`}
                    exchanges={displayActivity.exchanges}
                    isCollapsed={materialsCollapsed}
                    onToggle={() => setMaterialsCollapsed(!materialsCollapsed)}
                    activityDatabase={displayActivity.database}
                    activityCode={displayActivity.code}
                    onAddExchange={handleAddExchange}
                    onDeleteExchange={handleDeleteExchange}
                    onUpdateExchange={handleUpdateExchange}
                    isEditable={true}
                  />

                  {/* 3. Metadata Section */}
                  <Card>
                    <CardHeader
                      className="cursor-pointer"
                      onClick={() => setMetadataCollapsed(!metadataCollapsed)}
                    >
                      <CardTitle className="flex items-center gap-2">
                        <ChevronRight
                          className={`h-5 w-5 transition-transform ${!metadataCollapsed ? 'rotate-90' : ''}`}
                        />
                        <FileText className="h-5 w-5 text-primary" />
                        <span>Metadata</span>
                        <Badge variant="outline" className="ml-auto">
                          {displayActivity.metadata ? Object.keys(displayActivity.metadata).length : 0} fields
                        </Badge>
                      </CardTitle>
                    </CardHeader>

                    {!metadataCollapsed && (
                      <CardContent>
                        {displayActivity.metadata && Object.keys(displayActivity.metadata).length > 0 ? (
                          <div className="space-y-3">
                            {Object.entries(displayActivity.metadata).map(([key, value]) => (
                              <div
                                key={key}
                                className="bg-muted/30 rounded-lg p-3 hover:bg-muted/50 transition-colors"
                              >
                                <p className="text-xs font-medium text-muted-foreground mb-1">
                                  {key}
                                </p>
                                <p className="text-sm font-medium break-words">{value}</p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground text-center py-4">
                            No metadata available
                          </p>
                        )}
                      </CardContent>
                    )}
                  </Card>
                </div>

                {/* Footer spacing */}
                <div className="h-6" />
              </>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
