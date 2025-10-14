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
  PanOnScrollMode,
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
import { Loader2, Network, Check, ChevronsUpDown, X, MapPin, Database as DatabaseIcon, Package } from 'lucide-react'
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
import ActivityNode from '@/components/graph/ActivityNode'
import EditableEdge from '@/components/graph/EditableEdge'
import { AddInputDialog } from '@/components/graph/AddInputDialog'
import type { Connection } from '@xyflow/react'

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
    productionAmount?: number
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

// Register custom node and edge types
const nodeTypes = {
  activity: ActivityNode,
}

const edgeTypes = {
  editable: EditableEdge,
}

export function ActivityGraph() {
  const { currentProject, databases, fetchProjects, isLoading, error } = useAppStore()
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [activities, setActivities] = useState<Activity[]>([])
  const [, setLoadingActivities] = useState(false)
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null)
  const [loadingGraph, setLoadingGraph] = useState(false)
  const [open, setOpen] = useState(false)

  // Depth controls
  const [inputDepth, setInputDepth] = useState<number>(1)

  // Collapsed nodes tracking
  const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(new Set())

  // Selected node for context panel
  const [selectedNode, setSelectedNode] = useState<{ id: string; data: any } | null>(null)

  // Add input dialog state
  const [addInputDialogOpen, setAddInputDialogOpen] = useState(false)
  const [pendingConnection, setPendingConnection] = useState<{
    sourceNodeId: string
    targetNodeId: string | null
  } | null>(null)

  const [nodes, setNodes, onNodesChange] = useNodesState<GraphNode>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<GraphEdge>([])

  // Handle node collapse/expand
  const handleToggleCollapse = useCallback((nodeId: string) => {
    setCollapsedNodes((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(nodeId)) {
        newSet.delete(nodeId)
      } else {
        newSet.add(nodeId)
      }
      return newSet
    })
  }, [])

  // Handle node click for context panel
  const handleNodeClick = useCallback((nodeId: string, nodeData: any) => {
    setSelectedNode({ id: nodeId, data: nodeData })
  }, [])

  // Handle edge amount change
  const handleAmountChange = useCallback(
    async (edgeId: string, newAmount: number) => {
      console.log(`Updating edge ${edgeId} amount to ${newAmount}`)

      // Parse edge ID to get source and target node IDs
      // Format: "sourceDb::sourceCode->targetDb::targetCode"
      const [sourceNodeId, targetNodeId] = edgeId.split('->')
      const [sourceDb, sourceCode] = sourceNodeId.split('::')
      const [targetDb, targetCode] = targetNodeId.split('::')

      try {
        // Update the edge amount in the backend
        await api.updateExchange(
          targetDb,
          targetCode,
          sourceDb,
          sourceCode,
          { amount: newAmount }
        )

        // Update the edge in the local state
        setEdges((eds) =>
          eds.map((edge) => {
            if (edge.id === edgeId) {
              return {
                ...edge,
                label: `${newAmount.toFixed(2)} ${edge.data.unit}`,
                data: {
                  ...edge.data,
                  amount: newAmount,
                },
              }
            }
            return edge
          })
        )

        console.log(`Successfully updated edge ${edgeId}`)
      } catch (err) {
        console.error(`Failed to update edge ${edgeId}:`, err)
        // TODO: Show error toast to user
      }
    },
    [setEdges]
  )

  // Handle connecting two existing nodes
  const handleConnectExistingNodes = useCallback(
    async (sourceNodeId: string, targetNodeId: string) => {
      console.log(`Connecting existing nodes: ${sourceNodeId} -> ${targetNodeId}`)

      const [sourceDb, sourceCode] = sourceNodeId.split('::')
      const [targetDb, targetCode] = targetNodeId.split('::')

      const edgeId = `${sourceNodeId}->${targetNodeId}`

      try {
        // Check if edge already exists
        const existingEdge = edges.find(e => e.id === edgeId)
        if (existingEdge) {
          console.log('Edge already exists, skipping creation')
          return
        }

        // Add exchange in backend (source is input to target)
        await api.addExchange(targetDb, targetCode, {
          input_database: sourceDb,
          input_code: sourceCode,
          amount: 0, // Initialize with zero
          type: 'technosphere',
        })

        // Add edge to graph
        const newEdge: GraphEdge = {
          id: edgeId,
          source: sourceNodeId,
          target: targetNodeId,
          type: 'editable',
          animated: false,
          style: {
            stroke: '#94a3b8',
            strokeWidth: 2,
          },
          data: {
            amount: 0,
            unit: 'unit', // Will be updated when user edits
            onAmountChange: handleAmountChange,
          },
        }

        setEdges((eds) => [...eds, newEdge])
        console.log('Successfully connected nodes and added exchange')
      } catch (err) {
        console.error('Failed to connect nodes:', err)
        // TODO: Show error toast
      }
    },
    [edges, setEdges, handleAmountChange]
  )

  // Handle connection between nodes
  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return

      console.log('Connection created:', connection)

      // Check if target node exists (connecting to existing node)
      const targetNode = nodes.find(n => n.id === connection.target)

      if (targetNode) {
        // Connecting two existing nodes
        handleConnectExistingNodes(connection.source, connection.target)
      } else {
        // Dragging to empty space - open dialog
        setPendingConnection({
          sourceNodeId: connection.source,
          targetNodeId: null,
        })
        setAddInputDialogOpen(true)
      }
    },
    [nodes, handleConnectExistingNodes]
  )

  // Handle selecting existing activity from dialog
  const handleSelectExistingActivity = useCallback(
    async (database: string, code: string) => {
      if (!pendingConnection) return

      const inputNodeId = `${database}::${code}`
      const targetNodeId = pendingConnection.sourceNodeId

      // Check if node already exists in graph
      const existingNode = nodes.find(n => n.id === inputNodeId)

      if (existingNode) {
        // Node exists, just add the edge
        await handleConnectExistingNodes(inputNodeId, targetNodeId)
      } else {
        // Fetch activity details to add to graph
        try {
          const activity = await api.getActivity(database, code)

          // Calculate position for new node (place it to the right of the target)
          const targetNode = nodes.find(n => n.id === targetNodeId)
          const newX = targetNode ? targetNode.position.x + HORIZONTAL_SPACING : HORIZONTAL_SPACING
          const newY = targetNode ? targetNode.position.y : 0

          // Add node to graph
          const newNode: GraphNode = {
            id: inputNodeId,
            type: 'activity',
            position: { x: newX, y: newY },
            data: {
              label: activity.name,
              name: activity.name,
              location: activity.location || 'Unknown',
              database: database,
              code: code,
              unit: activity.unit || '',
              isCenter: false,
              depth: 0,
              direction: 'input',
              onToggleCollapse: handleToggleCollapse,
              onNodeClick: handleNodeClick,
            },
          }

          setNodes((nds) => [...nds, newNode])

          // Add exchange and edge
          await handleConnectExistingNodes(inputNodeId, targetNodeId)

          // Note: We don't rebuild the entire graph to avoid duplicate edges
          // The user can manually adjust node positions if needed
        } catch (err) {
          console.error('Failed to add activity:', err)
        }
      }

      setPendingConnection(null)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pendingConnection, nodes, selectedActivity, setNodes, handleConnectExistingNodes, handleToggleCollapse, handleNodeClick]
  )

  // Handle creating new activity from dialog
  const handleCreateNewActivity = useCallback(
    async (database: string, code: string, name: string, unit: string, location: string) => {
      if (!pendingConnection) return

      try {
        // Create activity in backend
        await api.createActivity(database, code, name, unit, location)

        // Now add it as input
        await handleSelectExistingActivity(database, code)
      } catch (err) {
        console.error('Failed to create activity:', err)
        // TODO: Show error toast
      }
    },
    [pendingConnection, handleSelectExistingActivity]
  )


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
    const visitedEdges = new Set<string>() // Track edges to prevent duplicates
    const nodePositions = new Map<string, { depth: number; index: number; direction: 'input' | 'output' | 'center' }>()
    const activityInfoMap = new Map<string, Activity>()
    const productionAmounts = new Map<string, number>() // Track production amounts per node

    try {
      // Track nodes at each depth for positioning
      const inputLayers: string[][] = Array.from({ length: inputDepth + 1 }, () => [])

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

          // Store production exchange amount (typically there's only one)
          if (detail.exchanges.production && detail.exchanges.production.length > 0) {
            const productionExchange = detail.exchanges.production[0]
            productionAmounts.set(nodeId, productionExchange.amount)
            console.log(`Production amount for ${nodeId}: ${productionExchange.amount}`)
          }

          // Process technosphere inputs (these are the upstream dependencies)
          if (detail.exchanges.technosphere && currentDepth <= inputDepth) {
            console.log(`Found ${detail.exchanges.technosphere.length} technosphere exchanges for ${activity.database}::${activity.code}`)
            for (const exchange of detail.exchanges.technosphere) {
              if (exchange.input_key) {
                const [inputDb, inputCode] = exchange.input_key
                const inputNodeId = createNodeId(inputDb, inputCode)
                const edgeId = `${inputNodeId}->${nodeId}`

                // Only add edge if it doesn't already exist
                if (!visitedEdges.has(edgeId)) {
                  visitedEdges.add(edgeId)

                  // Add edge from input to current (left to right)
                  newEdges.push({
                    id: edgeId,
                    source: inputNodeId,
                    target: nodeId,
                    type: 'editable', // Use custom editable edge
                    animated: false,
                    style: {
                      stroke: '#94a3b8',
                      strokeWidth: 2,
                    },
                    data: {
                      amount: exchange.amount,
                      unit: exchange.unit,
                      onAmountChange: handleAmountChange,
                    },
                  })
                }

                // Recursively traverse this input
                const inputActivity: Activity = {
                  key: [inputDb, inputCode],
                  name: exchange.input_name,
                  code: inputCode,
                  unit: exchange.unit,
                  location: exchange.input_location,
                  database: inputDb,
                }

                // Store activity info for later use
                activityInfoMap.set(inputNodeId, inputActivity)

                await traverseInputs(inputActivity, currentDepth + 1, nodeId)
              }
            }
          }
        } catch (err) {
          console.error(`Failed to load inputs for ${activity.name}:`, err)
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

      // Now mark center as visited to prevent duplicate processing
      visitedNodes.add(centerNodeId)

      // Store center activity info
      activityInfoMap.set(centerNodeId, centerActivity)

      // Create nodes with calculated positions
      for (const [nodeId, position] of nodePositions.entries()) {
        const [db, code] = nodeId.split('::')

        // Find activity info - first check our map, then fall back to the activities array
        let activityInfo = activityInfoMap.get(nodeId)
        if (!activityInfo) {
          activityInfo = activities.find(a => a.database === db && a.code === code)
        }

        let x = 0
        let y = 0

        if (position.direction === 'center') {
          // Center node is always at (0, 0)
          x = 0
          y = 0
        } else {
          const layerNodes = inputLayers[position.depth]

          const totalInLayer = layerNodes.length
          const verticalOffset = (position.index - (totalInLayer - 1) / 2) * VERTICAL_SPACING

          // FLIPPED: Inputs flow from RIGHT to LEFT (inputs on right side)
          // Inputs have POSITIVE X (they're on the right)
          // Higher depth = further right
          x = position.depth * HORIZONTAL_SPACING

          y = verticalOffset
        }

        newNodes.push({
          id: nodeId,
          type: 'activity', // Use custom activity node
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
            productionAmount: productionAmounts.get(nodeId),
          },
        })
      }

      // Center node is already added to nodePositions above, so it will be processed in the main loop

      console.log(`Graph building complete. Nodes: ${newNodes.length}, Edges: ${newEdges.length}`)
      console.log('Final nodes:', newNodes)
      console.log('Final edges:', newEdges)

      // Add handlers to all nodes
      const nodesWithHandlers = newNodes.map(node => ({
        ...node,
        data: {
          ...node.data,
          onToggleCollapse: handleToggleCollapse,
          onNodeClick: handleNodeClick,
        },
      }))

      setNodes(nodesWithHandlers)
      setEdges(newEdges)
    } catch (err) {
      console.error('Failed to build graph:', err)
    } finally {
      setLoadingGraph(false)
    }
  }, [inputDepth, activities, setNodes, setEdges, handleAmountChange])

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
  }, [selectedActivity, inputDepth, buildGraph])

  // Filter nodes and edges based on collapsed state
  useEffect(() => {
    if (nodes.length === 0) return

    // Find all nodes that should be hidden (descendants of collapsed nodes)
    const hiddenNodeIds = new Set<string>()

    const findDescendants = (nodeId: string) => {
      edges.forEach((edge) => {
        if (edge.source === nodeId && !hiddenNodeIds.has(edge.target)) {
          hiddenNodeIds.add(edge.target)
          findDescendants(edge.target)
        }
      })
    }

    collapsedNodes.forEach((nodeId) => {
      findDescendants(nodeId)
    })

    // Update node visibility
    setNodes((nds) =>
      nds.map((node) => ({
        ...node,
        hidden: hiddenNodeIds.has(node.id),
      }))
    )

    // Update edge visibility
    setEdges((eds) =>
      eds.map((edge) => ({
        ...edge,
        hidden: hiddenNodeIds.has(edge.source) || hiddenNodeIds.has(edge.target),
      }))
    )
  }, [collapsedNodes, setNodes, setEdges])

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

      {/* Controls Row - Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Database Selection */}
        {currentProject && (
          <div className="bg-card p-4 rounded-lg border">
            <Label className="text-sm font-medium mb-2 block">Database</Label>
            <DatabasesPanel
              databases={databases}
              selectedDatabase={selectedDatabase}
              onSelectDatabase={setSelectedDatabase}
            />
          </div>
        )}

        {/* Activity Selection */}
        {selectedDatabase && (
          <div className="bg-card p-4 rounded-lg border">
            <Label htmlFor="activity-select" className="text-sm font-medium mb-2 block">
              Select Activity
            </Label>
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
        )}

        {/* Depth Controls */}
        {selectedActivity && (
          <div className="bg-card p-4 rounded-lg border">
            <Label htmlFor="input-depth" className="text-sm font-medium mb-2 block">
              Input Depth (Upstream)
            </Label>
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
            <p className="text-xs text-muted-foreground mt-1">
              Levels of upstream dependencies
            </p>
          </div>
        )}
      </div>

      {/* Loading indicator */}
      {loadingGraph && (
        <div className="flex items-center justify-center p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
          <Loader2 className="h-4 w-4 animate-spin mr-2 text-blue-700 dark:text-blue-300" />
          <span className="text-blue-700 dark:text-blue-300">Building Graph...</span>
        </div>
      )}

      {/* React Flow Graph */}
      {selectedActivity && nodes.length > 0 && (
        <div className="h-[700px] border rounded-lg bg-background relative" data-testid="activity-graph">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            attributionPosition="bottom-left"
            panOnScroll={true}
            panOnScrollMode={PanOnScrollMode.Free}
            zoomOnScroll={false}
            zoomOnPinch={true}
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
              </div>
              <div className="pt-2 border-t text-xs text-muted-foreground">
                <div>Inputs (Upstream) →</div>
                <div className="text-xs text-muted-foreground mt-1">
                  Scroll to pan • Pinch to zoom
                </div>
              </div>
            </Panel>
          </ReactFlow>

          {/* Node Context Panel */}
          {selectedNode && (
            <div className="absolute right-4 top-4 bottom-4 w-80 bg-card border rounded-lg shadow-lg p-4 overflow-y-auto z-10">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-sm">Activity Details</h3>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0"
                  onClick={() => setSelectedNode(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-4 text-sm">
                {/* Activity Name */}
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1">Name</div>
                  <div className="font-medium">{selectedNode.data.name}</div>
                </div>

                {/* Location */}
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    Location
                  </div>
                  <div>{selectedNode.data.location}</div>
                </div>

                {/* Database */}
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                    <DatabaseIcon className="h-3 w-3" />
                    Database
                  </div>
                  <div className="font-mono text-xs">{selectedNode.data.database}</div>
                </div>

                {/* Unit */}
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1 flex items-center gap-1">
                    <Package className="h-3 w-3" />
                    Unit
                  </div>
                  <div>{selectedNode.data.unit}</div>
                </div>

                {/* Code */}
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1">Code</div>
                  <code className="text-xs font-mono bg-muted px-2 py-1 rounded block break-all">
                    {selectedNode.data.code}
                  </code>
                </div>

                {/* Node Type */}
                {!selectedNode.data.isCenter && (
                  <div>
                    <div className="text-xs font-medium text-muted-foreground mb-1">Type</div>
                    <div>
                      {selectedNode.data.direction === 'input' ? 'Input →' : '← Output'} • Level {selectedNode.data.depth}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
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

      {/* Add Input Dialog */}
      <AddInputDialog
        open={addInputDialogOpen}
        onClose={() => {
          setAddInputDialogOpen(false)
          setPendingConnection(null)
        }}
        onSelectExisting={handleSelectExistingActivity}
        onCreateNew={handleCreateNewActivity}
        databases={databases}
        activities={activities}
        sourceNodeId={pendingConnection?.sourceNodeId || null}
      />
    </div>
  )
}

export default ActivityGraph
