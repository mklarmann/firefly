/**
 * Activity Graph - React Flow Visualization
 *
 * Displays a single activity with its inputs (left) and outputs (right)
 * with configurable depth for upstream and downstream traversal
 */

import { useEffect, useState, useCallback } from 'react'
import {
  ReactFlow,
  Controls,
  Background,
  MiniMap,
  useNodesState,
  useEdgesState,
  Panel,
  BackgroundVariant,
  type Node,
  type Edge,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useAppStore } from '@/stores/appStore'
import { api } from '@/services/api'
import type { Activity, ActivityDetail } from '@/types/api'
import { DatabasesPanel } from '@/components/DatabasesPanel'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Loader2, Network, Check, ChevronsUpDown } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
import { cn } from '@/lib/utils'

interface GraphNode extends Node {
  data: {
    label: string
    name: string
    location: string
    database: string
    code: string
    unit: string
    isCenter: boolean
    depth: number
    direction: 'input' | 'output' | 'center'
  }
}

interface GraphEdge extends Edge {
  data: {
    amount: number
    unit: string
  }
}

const VERTICAL_SPACING = 120
const HORIZONTAL_SPACING = 300

export function ActivityGraph() {
  const { currentProject, databases, fetchProjects, isLoading, error } = useAppStore()
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [activities, setActivities] = useState<Activity[]>([])
  const [, setLoadingActivities] = useState(false)
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null)
  const [loadingGraph, setLoadingGraph] = useState(false)
  const [open, setOpen] = useState(false)

  // Depth controls
  const [inputDepth, setInputDepth] = useState<number>(2)
  const [outputDepth, setOutputDepth] = useState<number>(1)

  const [nodes, setNodes, onNodesChange] = useNodesState<GraphNode>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<GraphEdge>([])

  // Fetch projects on mount
  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  // Load activities when database is selected
  useEffect(() => {
    const loadActivities = async () => {
      if (!selectedDatabase) return

      setLoadingActivities(true)
      try {
        const result = await api.getActivities(selectedDatabase, 0, 1000)
        setActivities(result.activities)
      } catch (err) {
        console.error('Failed to load activities:', err)
      } finally {
        setLoadingActivities(false)
      }
    }

    loadActivities()
  }, [selectedDatabase])

  // Build graph recursively
  const buildGraph = useCallback(async (centerActivity: Activity) => {
    if (!centerActivity) return

    setLoadingGraph(true)
    const newNodes: GraphNode[] = []
    const newEdges: GraphEdge[] = []
    const visitedNodes = new Set<string>()
    const nodePositions = new Map<string, { depth: number; index: number; direction: 'input' | 'output' | 'center' }>()

    try {
      // Track nodes at each depth for positioning
      const inputLayers: string[][] = Array.from({ length: inputDepth + 1 }, () => [])
      const outputLayers: string[][] = Array.from({ length: outputDepth + 1 }, () => [])

      const createNodeId = (db: string, code: string) => `${db}::${code}`

      // Recursive function to traverse inputs (upstream dependencies)
      const traverseInputs = async (
        activity: Activity,
        currentDepth: number,
        _parentId: string | null
      ): Promise<void> => {
        if (currentDepth > inputDepth) return

        const nodeId = createNodeId(activity.database, activity.code)

        if (visitedNodes.has(nodeId)) return
        visitedNodes.add(nodeId)

        // Add to layer
        if (!inputLayers[currentDepth].includes(nodeId)) {
          inputLayers[currentDepth].push(nodeId)
          nodePositions.set(nodeId, {
            depth: currentDepth,
            index: inputLayers[currentDepth].length - 1,
            direction: 'input',
          })
        }

        // Fetch activity details
        try {
          console.log(`Fetching activity details for: ${activity.database}::${activity.code}`)
          const detail: ActivityDetail = await api.getActivity(activity.database, activity.code)
          console.log(`Activity detail for ${activity.database}::${activity.code}:`, detail)

          // Process technosphere inputs (these are the upstream dependencies)
          if (detail.exchanges.technosphere && currentDepth <= inputDepth) {
            console.log(`Found ${detail.exchanges.technosphere.length} technosphere exchanges for ${activity.database}::${activity.code}`)
            for (const exchange of detail.exchanges.technosphere) {
              if (exchange.input_key) {
                const [inputDb, inputCode] = exchange.input_key
                const inputNodeId = createNodeId(inputDb, inputCode)

                // Add edge from input to current (left to right)
                newEdges.push({
                  id: `${inputNodeId}->${nodeId}`,
                  source: inputNodeId,
                  target: nodeId,
                  label: `${exchange.amount.toFixed(2)} ${exchange.unit}`,
                  type: 'smoothstep',
                  animated: false,
                  data: {
                    amount: exchange.amount,
                    unit: exchange.unit,
                  },
                })

                // Recursively traverse this input
                const inputActivity: Activity = {
                  key: [inputDb, inputCode],
                  name: exchange.input_name,
                  code: inputCode,
                  unit: exchange.unit,
                  location: exchange.input_location,
                  database: inputDb,
                }

                await traverseInputs(inputActivity, currentDepth + 1, nodeId)
              }
            }
          }
        } catch (err) {
          console.error(`Failed to load inputs for ${activity.name}:`, err)
        }
      }

      // Recursive function to traverse outputs (downstream consumers)
      const traverseOutputs = async (
        activity: Activity,
        currentDepth: number
      ): Promise<void> => {
        if (currentDepth > outputDepth) return

        const nodeId = createNodeId(activity.database, activity.code)

        if (currentDepth === 0) {
          // Don't mark center as visited yet for outputs
          if (!outputLayers[currentDepth].includes(nodeId)) {
            outputLayers[currentDepth].push(nodeId)
          }
        }

        // Fetch activity details to get production exchanges
        try {
          console.log(`Fetching activity details for outputs: ${activity.database}::${activity.code}`)
          const detail: ActivityDetail = await api.getActivity(activity.database, activity.code)
          console.log(`Activity detail for outputs ${activity.database}::${activity.code}:`, detail)

          // For outputs, we need to find activities that consume this one
          // This is more complex because we need to search for activities that have this as an input
          // For now, we'll show production exchanges as outputs
          if (detail.exchanges.production && currentDepth <= outputDepth) {
            console.log(`Found ${detail.exchanges.production.length} production exchanges for ${activity.database}::${activity.code}`)
            // Production exchanges show what this activity produces
            for (const exchange of detail.exchanges.production.slice(0, 3)) {
              if (exchange.input_key) {
                const [outputDb, outputCode] = exchange.input_key
                const outputNodeId = createNodeId(outputDb, outputCode)

                if (!visitedNodes.has(outputNodeId)) {
                  visitedNodes.add(outputNodeId)

                  if (!outputLayers[currentDepth + 1].includes(outputNodeId)) {
                    outputLayers[currentDepth + 1].push(outputNodeId)
                    nodePositions.set(outputNodeId, {
                      depth: currentDepth + 1,
                      index: outputLayers[currentDepth + 1].length - 1,
                      direction: 'output',
                    })
                  }

                  // Add edge from current to output (left to right)
                  newEdges.push({
                    id: `${nodeId}->${outputNodeId}`,
                    source: nodeId,
                    target: outputNodeId,
                    label: `${exchange.amount.toFixed(2)} ${exchange.unit}`,
                    type: 'smoothstep',
                    animated: false,
                    data: {
                      amount: exchange.amount,
                      unit: exchange.unit,
                    },
                  })

                  const outputActivity: Activity = {
                    key: [outputDb, outputCode],
                    name: exchange.input_name,
                    code: outputCode,
                    unit: exchange.unit,
                    location: exchange.input_location,
                    database: outputDb,
                  }

                  await traverseOutputs(outputActivity, currentDepth + 1)
                }
              }
            }
          }
        } catch (err) {
          console.error(`Failed to load outputs for ${activity.name}:`, err)
        }
      }

      // Start traversal from center activity
      const centerNodeId = createNodeId(centerActivity.database, centerActivity.code)
      
      // Add center node to positioning (it will be positioned at center regardless of layers)
      nodePositions.set(centerNodeId, {
        depth: 0,
        index: 0,
        direction: 'center',
      })

      // Traverse inputs (upstream) - start from depth 0 to process center activity's inputs
      await traverseInputs(centerActivity, 0, null)

      // Traverse outputs (downstream) - start from depth 0 to process center activity's outputs
      await traverseOutputs(centerActivity, 0)

      // Now mark center as visited to prevent duplicate processing
      visitedNodes.add(centerNodeId)

      // Create nodes with calculated positions
      for (const [nodeId, position] of nodePositions.entries()) {
        const [db, code] = nodeId.split('::')

        // Find activity info
        let activityInfo = activities.find(a => a.database === db && a.code === code)
        if (!activityInfo && db === centerActivity.database && code === centerActivity.code) {
          activityInfo = centerActivity
        }

        let x = 0
        let y = 0

        if (position.direction === 'center') {
          // Center node is always at (0, 0)
          x = 0
          y = 0
        } else {
          const layerNodes = position.direction === 'input'
            ? inputLayers[position.depth]
            : outputLayers[position.depth]

          const totalInLayer = layerNodes.length
          const verticalOffset = (position.index - (totalInLayer - 1) / 2) * VERTICAL_SPACING

          x = position.direction === 'input'
            ? -position.depth * HORIZONTAL_SPACING
            : position.depth * HORIZONTAL_SPACING
          
          y = verticalOffset
        }

        newNodes.push({
          id: nodeId,
          type: 'default',
          position: { x, y },
          data: {
            label: activityInfo?.name || code,
            name: activityInfo?.name || code,
            location: activityInfo?.location || 'Unknown',
            database: db,
            code: code,
            unit: activityInfo?.unit || '',
            isCenter: nodeId === centerNodeId,
            depth: position.depth,
            direction: position.direction,
          },
          style: nodeId === centerNodeId ? {
            backgroundColor: '#3b82f6',
            color: 'white',
            fontWeight: 'bold',
            border: '3px solid #1e40af',
          } : undefined,
        })
      }

      // Center node is already added to nodePositions above, so it will be processed in the main loop

      console.log(`Graph building complete. Nodes: ${newNodes.length}, Edges: ${newEdges.length}`)
      console.log('Final nodes:', newNodes)
      console.log('Final edges:', newEdges)
      
      setNodes(newNodes)
      setEdges(newEdges)
    } catch (err) {
      console.error('Failed to build graph:', err)
    } finally {
      setLoadingGraph(false)
    }
  }, [inputDepth, outputDepth, activities, setNodes, setEdges])

  const handleActivitySelect = (activityCode: string) => {
    const activity = activities.find(a => a.code === activityCode)
    if (activity) {
      setSelectedActivity(activity)
      setOpen(false)
    }
  }

  // Auto-build graph when activity or depth settings change
  useEffect(() => {
    if (selectedActivity) {
      buildGraph(selectedActivity)
    }
  }, [selectedActivity, inputDepth, outputDepth, buildGraph])

  // Loading and error states
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="ml-2 text-lg">Loading...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="bg-destructive/10 border border-destructive text-destructive px-4 py-3 rounded">
          <strong>Error:</strong> {error}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Network className="h-6 w-6" />
        <h1 className="text-2xl font-bold">Activity Graph Visualization</h1>
      </div>

      {/* Database Selection */}
      {currentProject && (
        <DatabasesPanel
          databases={databases}
          selectedDatabase={selectedDatabase}
          onSelectDatabase={setSelectedDatabase}
        />
      )}

      {/* Activity Selection */}
      {selectedDatabase && (
        <div className="bg-card p-4 rounded-lg border space-y-4">
          <div className="space-y-2">
            <Label htmlFor="activity-select">Select Activity</Label>
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button
                  id="activity-select"
                  variant="outline"
                  role="combobox"
                  aria-expanded={open}
                  className="w-full justify-between"
                  data-testid="activity-select-button"
                >
                  {selectedActivity ? (
                    <span className="truncate">
                      {selectedActivity.name}
                    </span>
                  ) : (
                    "Select activity..."
                  )}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[600px] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search activities..." />
                  <CommandList>
                    <CommandEmpty>No activities found.</CommandEmpty>
                    <CommandGroup>
                      {activities.slice(0, 100).map((activity) => (
                        <CommandItem
                          key={`${activity.database}-${activity.code}`}
                          value={`${activity.name} ${activity.location} ${activity.code}`}
                          onSelect={() => handleActivitySelect(activity.code)}
                          data-testid={`activity-option-${activity.code}`}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedActivity?.code === activity.code ? "opacity-100" : "opacity-0"
                            )}
                          />
                          <div className="flex-1 overflow-hidden">
                            <div className="font-medium truncate">{activity.name}</div>
                            <div className="text-sm text-muted-foreground truncate">
                              {activity.location} • {activity.unit}
                            </div>
                          </div>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {selectedActivity && (
            <div className="p-3 bg-blue-50 dark:bg-blue-950 rounded border border-blue-200 dark:border-blue-800">
              <div className="text-sm font-medium text-blue-900 dark:text-blue-100">
                Selected Activity:
              </div>
              <div className="font-semibold text-blue-900 dark:text-blue-100">
                {selectedActivity.name}
              </div>
              <div className="text-sm text-blue-700 dark:text-blue-300">
                {selectedActivity.location} • {selectedActivity.unit}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Depth Controls */}
      {selectedActivity && (
        <div className="bg-card p-4 rounded-lg border">
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="space-y-2">
              <Label htmlFor="input-depth">Input Depth (Upstream)</Label>
              <Select
                value={inputDepth.toString()}
                onValueChange={(val) => setInputDepth(parseInt(val))}
              >
                <SelectTrigger id="input-depth" data-testid="input-depth-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[0, 1, 2, 3, 4, 5].map((depth) => (
                    <SelectItem key={depth} value={depth.toString()}>
                      {depth} level{depth !== 1 ? 's' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                How many levels of inputs (left) to show
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="output-depth">Output Depth (Downstream)</Label>
              <Select
                value={outputDepth.toString()}
                onValueChange={(val) => setOutputDepth(parseInt(val))}
              >
                <SelectTrigger id="output-depth" data-testid="output-depth-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[0, 1, 2, 3, 4, 5].map((depth) => (
                    <SelectItem key={depth} value={depth.toString()}>
                      {depth} level{depth !== 1 ? 's' : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                How many levels of outputs (right) to show
              </p>
            </div>
          </div>

          {loadingGraph && (
            <div className="flex items-center justify-center p-4 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Building Graph...
            </div>
          )}
        </div>
      )}

      {/* React Flow Graph */}
      {selectedActivity && nodes.length > 0 && (
        <div className="h-[700px] border rounded-lg bg-background" data-testid="activity-graph">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            fitView
            attributionPosition="bottom-left"
          >
            <Background variant={BackgroundVariant.Dots} gap={12} size={1} />
            <Controls />
            <MiniMap
              nodeStrokeWidth={3}
              zoomable
              pannable
            />
            <Panel position="top-right" className="bg-card p-3 rounded border text-sm space-y-2">
              <div className="font-semibold">Graph Info</div>
              <div className="space-y-1 text-xs">
                <div><strong>Center:</strong> {selectedActivity.name.substring(0, 30)}...</div>
                <div><strong>Nodes:</strong> {nodes.length}</div>
                <div><strong>Edges:</strong> {edges.length}</div>
                <div><strong>Input Depth:</strong> {inputDepth}</div>
                <div><strong>Output Depth:</strong> {outputDepth}</div>
              </div>
              <div className="pt-2 border-t text-xs text-muted-foreground">
                <div>← Inputs (Upstream)</div>
                <div>→ Outputs (Downstream)</div>
              </div>
            </Panel>
          </ReactFlow>
        </div>
      )}

      {/* Empty state */}
      {!selectedDatabase && (
        <div className="flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-lg">
          <Network className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Database Selected</h3>
          <p className="text-muted-foreground text-center">
            Select a database above to view activities and build a graph visualization
          </p>
        </div>
      )}

      {selectedDatabase && !selectedActivity && (
        <div className="flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-lg">
          <Network className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No Activity Selected</h3>
          <p className="text-muted-foreground text-center">
            Select an activity from the dropdown above to visualize its supply chain
          </p>
        </div>
      )}
    </div>
  )
}

export default ActivityGraph
