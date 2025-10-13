/**
 * Activity Detail Sheet Component (Side Panel)
 *
 * Features:
 * - Slides in from right side using shadcn Sheet component
 * - Max width of 3xl for comfortable viewing
 * - Contains three collapsible sections:
 *   1. Impact Assessment (with auto-calculation)
 *   2. Materials Flow (inputs/outputs)
 *   3. Metadata (activity properties)
 * - Scrollable content with ScrollArea
 * - Non-blocking side panel instead of full-screen modal
 */

import { useState } from 'react'
import { ChevronRight, Info, FileText } from 'lucide-react'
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

  // Exchange management handlers
  const handleAddExchange = async (exchange: ExchangeCreate) => {
    if (!activity) return

    try {
      const updated = await api.addExchange(
        activity.database,
        activity.code,
        exchange
      )
      if (onActivityUpdate) {
        onActivityUpdate(updated)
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

    try {
      const updated = await api.updateExchange(
        activity.database,
        activity.code,
        inputDatabase,
        inputCode,
        { amount }
      )
      if (onActivityUpdate) {
        onActivityUpdate(updated)
      }
    } catch (error) {
      console.error('Failed to update exchange:', error)
      throw error
    }
  }

  if (!activity) return null

  // Convert ActivityDetail to Activity for Impact Assessment
  const activityForLCA: Activity = {
    key: activity.key,
    name: activity.name,
    code: activity.code,
    unit: activity.unit,
    location: activity.location,
    database: activity.database,
  }

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="sm:max-w-3xl w-full p-0">
        <ScrollArea className="h-full">
          <div className="px-6 py-4">
            {/* Header Section */}
            <SheetHeader className="mb-6">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <SheetTitle className="text-2xl mb-2">{activity.name}</SheetTitle>
                  <SheetDescription className="text-base">
                    Activity details, environmental impacts, and material flows
                  </SheetDescription>
                </div>
              </div>

              {/* Basic Info Cards */}
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="bg-muted/30 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Database</p>
                  <p className="font-medium text-sm">{activity.database}</p>
                </div>
                <div className="bg-muted/30 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Code</p>
                  <p className="font-medium text-sm font-mono">{activity.code}</p>
                </div>
                <div className="bg-muted/30 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Location</p>
                  <p className="font-medium text-sm">{activity.location || 'Global'}</p>
                </div>
                <div className="bg-muted/30 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Unit</p>
                  <p className="font-medium text-sm">{activity.unit}</p>
                </div>
              </div>

              {/* Comment if available */}
              {activity.comment && (
                <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3 mt-3">
                  <div className="flex items-start gap-2">
                    <Info className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-blue-900 dark:text-blue-100">{activity.comment}</p>
                  </div>
                </div>
              )}
            </SheetHeader>

            {/* Main Content Sections */}
            <div className="space-y-4">
              {/* 1. Impact Assessment Section */}
              <ImpactAssessmentSection
                activity={activityForLCA}
                isCollapsed={impactCollapsed}
                onToggle={() => setImpactCollapsed(!impactCollapsed)}
              />

              {/* 2. Materials Flow Section */}
              <MaterialsFlowSection
                exchanges={activity.exchanges}
                isCollapsed={materialsCollapsed}
                onToggle={() => setMaterialsCollapsed(!materialsCollapsed)}
                activityDatabase={activity.database}
                activityCode={activity.code}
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
                      {Object.keys(activity.metadata).length} fields
                    </Badge>
                  </CardTitle>
                </CardHeader>

                {!metadataCollapsed && (
                  <CardContent>
                    {Object.keys(activity.metadata).length > 0 ? (
                      <div className="space-y-3">
                        {Object.entries(activity.metadata).map(([key, value]) => (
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
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
