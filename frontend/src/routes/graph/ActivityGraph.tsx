/**
 * Activity Graph - React Flow Visualization
 *
 * Displays a single activity with its inputs (left) and outputs (right)
 * with configurable depth for upstream and downstream traversal
 */
import { useEffect, useState, useCallback, useRef } from 'react'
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
  useReactFlow,
  ReactFlowProvider,
  type Node,
  type Edge,
  type OnConnectEnd,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  forceSimulation,
  forceManyBody,
  forceCollide,
  forceX,
  forceY,
  forceLink,
  forceCenter,
  type ForceLink,
} from 'd3-force'
import { useAppStore } from '@/stores/appStore'
import { api } from '@/services/api'
import type { Activity, ActivityDetail } from '@/types/api'
import { DatabasesPanel } from '@/components/DatabasesPanel'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Loader2, Network, Check, ChevronsUpDown, Plus } from 'lucide-react'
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
import ActivityNode, { type ActivityNodeData } from '@/components/graph/ActivityNode'
import EditableEdge, { type EditableEdgeData } from '@/components/graph/EditableEdge'
import { AddInputDialog } from '@/components/graph/AddInputDialog'
import { ActivityDetailSheet } from '@/components/ActivityDetailSheet'
import type { Connection } from '@xyflow/react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

type GraphNode = Node<ActivityNodeData, 'activity'>
type GraphEdge = Edge<EditableEdgeData, 'editable'>

// D3 Force Simulation Node Type
interface D3Node {
  id: string
  x: number
  y: number
  radius: number
  type?: string
  originalNode: GraphNode
  index: number
  vx?: number
  vy?: number
  fx?: number | null
  fy?: number | null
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

function ActivityGraphInner() {
  const { currentProject, databases, fetchProjects, fetchDatabases, isLoading, error } =
    useAppStore()
  const { fitView } = useReactFlow()
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [activities, setActivities] = useState<Activity[]>([])
  const [, setLoadingActivities] = useState(false)
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null)
  const [loadingGraph, setLoadingGraph] = useState(false)
  const [open, setOpen] = useState(false)

  // Depth controls
  const [inputDepth, setInputDepth] = useState<number>(1)

  // Per-node depth overrides (for manual expansion)
  const [nodeDepthOverrides, setNodeDepthOverrides] = useState<Map<string, number>>(new Map())

  // Track actual node depths (ref to avoid circular dependencies)
  const nodeDepthsRef = useRef<Map<string, number>>(new Map())

  // Collapsed nodes tracking
  const [collapsedNodes, setCollapsedNodes] = useState<Set<string>>(new Set())

  // Layout controls
  const [activeLayout, setActiveLayout] = useState<string>('default')

  // Selected node for detail sheet
  const [selectedNodeDetail, setSelectedNodeDetail] = useState<ActivityDetail | null>(null)
  const [detailSheetOpen, setDetailSheetOpen] = useState(false)

  // Add input dialog state
  const [addInputDialogOpen, setAddInputDialogOpen] = useState(false)
  const [pendingConnection, setPendingConnection] = useState<{
    sourceNodeId: string
    targetNodeId: string | null
  } | null>(null)

  // New activity dialog state
  const [newActivityDialogOpen, setNewActivityDialogOpen] = useState(false)
  const [newActivityForm, setNewActivityForm] = useState({
    name: '',
    code: '',
    unit: 'kg',
    location: 'GLO',
    productionAmount: 1,
  })

  // New database dialog state
  const [createDatabaseDialogOpen, setCreateDatabaseDialogOpen] = useState(false)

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

  // Handle node click for detail sheet
  const handleNodeClick = useCallback(async (nodeId: string) => {
    if (!currentProject) return
    try {
      const [database, code] = nodeId.split('::')
      const detail = await api.getActivity(database, code)
      setSelectedNodeDetail(detail)
      setDetailSheetOpen(true)
    } catch (error) {
      console.error('Failed to load activity detail:', error)
    }
  }, [currentProject])

  // Handle node expansion (show one more level of inputs for a specific node)
  const handleNodeExpand = useCallback((nodeId: string) => {
    console.log(`Expanding node: ${nodeId}`)

    // Note: We don't check for biosphere nodes here because:
    // 1. The expand button is already hidden for biosphere nodes in ActivityNode.tsx
    // 2. Including nodes in the dependency array creates a circular dependency
    //    that causes infinite re-renders (nodes changes -> handleNodeExpand recreates
    //    -> buildGraph recreates -> setNodes called -> nodes changes -> repeat)

    // Update depth override for this node
    // This will trigger a graph rebuild via the useEffect below
    setNodeDepthOverrides((prev) => {
      // Get the node's depth from the ref (populated during graph building)
      const nodeDepth = nodeDepthsRef.current.get(nodeId)
      if (nodeDepth === undefined) {
        console.error(`Node ${nodeId} depth not found for expansion`)
        return prev
      }

      const currentLimit = prev.get(nodeId) || inputDepth

      // New limit should allow showing one more level beyond the node's current depth
      // If node is at depth 2 with limit 2, new limit should be 3 to show depth 3 inputs
      const newLimit = Math.max(currentLimit, nodeDepth) + 1

      console.log(
        `Expanding ${nodeId}: nodeDepth=${nodeDepth}, ` +
        `currentLimit=${currentLimit}, newLimit=${newLimit}`
      )

      const newMap = new Map(prev)
      newMap.set(nodeId, newLimit)
      return newMap
    })
  }, [inputDepth])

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
        if (!currentProject) return
        // Update the edge amount in the backend
        await api.updateExchange(
          targetDb,
          targetCode,
          sourceDb,
          sourceCode,
          newAmount
        )

        // Update the edge in the local state
        setEdges((eds) =>
          eds.map((edge): GraphEdge => {
            if (edge.id === edgeId && edge.data) {
              const currentData = edge.data as EditableEdgeData
              return {
                ...edge,
                label: `${newAmount.toFixed(2)} ${currentData.unit}`,
                data: {
                  ...currentData,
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
    [currentProject, setEdges]
  )

  // Handle edge deletion
  const handleEdgeDelete = useCallback(
    async (edgeId: string) => {
      console.log(`Deleting edge ${edgeId}`)

      // Parse edge ID to get source and target node IDs
      const [sourceNodeId, targetNodeId] = edgeId.split('->')
      const [sourceDb, sourceCode] = sourceNodeId.split('::')
      const [targetDb, targetCode] = targetNodeId.split('::')

      try {
        if (!currentProject) return
        // Delete exchange in backend
        await api.deleteExchange(targetDb, targetCode, sourceDb, sourceCode)

        // Remove edge from graph
        setEdges((eds) => eds.filter((edge) => edge.id !== edgeId))

        console.log(`Successfully deleted edge ${edgeId}`)
      } catch (err) {
        console.error(`Failed to delete edge ${edgeId}:`, err)
        // TODO: Show error toast to user
      }
    },
    [currentProject, setEdges]
  )

  // Handle connecting two existing nodes
  const handleConnectExistingNodes = useCallback(
    async (sourceNodeId: string, targetNodeId: string, defaultAmount: number = 1, defaultUnit: string = 'unit') => {
      console.log(`Connecting existing nodes: ${sourceNodeId} -> ${targetNodeId}`)

      // Check if the target node is a biosphere node - biosphere nodes cannot have inputs added
      const targetNode = nodes.find(n => n.id === targetNodeId)
      if (targetNode?.data.isBiosphere) {
        console.log('Cannot add inputs to biosphere node:', targetNodeId)
        return
      }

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
        if (!currentProject) return
        await api.addExchange(targetDb, targetCode, sourceDb, sourceCode, defaultAmount, 'technosphere')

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
          label: `${defaultAmount.toFixed(2)} ${defaultUnit}`,
          data: {
            amount: defaultAmount,
            unit: defaultUnit,
            onAmountChange: handleAmountChange,
            onDelete: handleEdgeDelete,
          },
        }

        setEdges((eds) => [...eds, newEdge])
        console.log('Successfully connected nodes and added exchange')
      } catch (err) {
        console.error('Failed to connect nodes:', err)
        // TODO: Show error toast
      }
    },
    [nodes, currentProject, edges, setEdges, handleAmountChange, handleEdgeDelete]
  )

  // Handle connection between nodes
  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return

      console.log('Connection created:', connection)

      // Connecting two existing nodes
      handleConnectExistingNodes(connection.source, connection.target)
    },
    [handleConnectExistingNodes]
  )

  // Handle connection end (for dragging to empty space)
  const onConnectEnd: OnConnectEnd = useCallback(
    (_event, connectionState) => {
      // Only open dialog if we started from a node but didn't connect to anything
      if (connectionState.fromNode && !connectionState.toNode) {
        // Check if the source node is a biosphere node - biosphere nodes cannot have inputs added
        const sourceNode = nodes.find(n => n.id === connectionState.fromNode?.id)
        if (sourceNode?.data.isBiosphere) {
          console.log('Cannot add inputs to biosphere node:', connectionState.fromNode.id)
          return
        }

        console.log('Connection dragged to empty space from:', connectionState.fromNode.id)
        setPendingConnection({
          sourceNodeId: connectionState.fromNode.id,
          targetNodeId: null,
        })
        setAddInputDialogOpen(true)
      }
    },
    [nodes]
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
        // Node exists, just add the edge with amount 1 and the existing node's unit
        const nodeUnit = existingNode.data.unit || 'unit'
        await handleConnectExistingNodes(inputNodeId, targetNodeId, 1, nodeUnit)
      } else {
        // Fetch activity details to add to graph
        try {
          if (!currentProject) return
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

          // Add exchange and edge with amount 1 and the activity's unit
          const activityUnit = activity.unit || 'unit'
          await handleConnectExistingNodes(inputNodeId, targetNodeId, 1, activityUnit)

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
        if (!currentProject) return
        // Create activity in backend
        await api.createActivity(database, code, name, unit, location)

        // Now add it as input
        await handleSelectExistingActivity(database, code)
      } catch (err) {
        console.error('Failed to create activity:', err)
        // TODO: Show error toast
      }
    },
    [currentProject, pendingConnection, handleSelectExistingActivity]
  )

  // Handle selecting biosphere flow from dialog
  const handleSelectBiosphereFlow = useCallback(
    async (database: string, code: string) => {
      if (!pendingConnection) return

      const inputNodeId = `${database}::${code}`
      const targetNodeId = pendingConnection.sourceNodeId

      // Check if node already exists in graph
      const existingNode = nodes.find((n) => n.id === inputNodeId)

      if (existingNode) {
        // Node exists, just add the edge with biosphere exchange type
        const nodeUnit = existingNode.data.unit || 'unit'
        try {
          if (!currentProject) return

          const [targetDb, targetCode] = targetNodeId.split('::')
          const edgeId = `${inputNodeId}->${targetNodeId}`

          // Check if edge already exists
          const existingEdge = edges.find((e) => e.id === edgeId)
          if (existingEdge) {
            console.log('Edge already exists, skipping creation')
            return
          }

          // Add biosphere exchange in backend
          await api.addExchange(targetDb, targetCode, database, code, 1, 'biosphere')

          // Add edge to graph with biosphere styling
          const newEdge: GraphEdge = {
            id: edgeId,
            source: inputNodeId,
            target: targetNodeId,
            type: 'editable',
            animated: false,
            style: {
              stroke: '#10b981', // Green for biosphere
              strokeWidth: 2,
              strokeDasharray: '5,5', // Dashed line
            },
            label: `${(1).toFixed(2)} ${nodeUnit}`,
            data: {
              amount: 1,
              unit: nodeUnit,
              onAmountChange: handleAmountChange,
              onDelete: handleEdgeDelete,
            },
          }

          setEdges((eds) => [...eds, newEdge])
          console.log('Successfully added biosphere flow')
        } catch (err) {
          console.error('Failed to add biosphere flow:', err)
        }
      } else {
        // Fetch flow details to add to graph
        try {
          if (!currentProject) return
          const flow = await api.getActivity(database, code)

          // Calculate position for new node (place it to the right of the target)
          const targetNode = nodes.find((n) => n.id === targetNodeId)
          const newX = targetNode ? targetNode.position.x + HORIZONTAL_SPACING : HORIZONTAL_SPACING
          const newY = targetNode ? targetNode.position.y : 0

          // Add node to graph (marked as biosphere)
          const newNode: GraphNode = {
            id: inputNodeId,
            type: 'activity',
            position: { x: newX, y: newY },
            data: {
              label: flow.name,
              name: flow.name,
              location: flow.location || 'Biosphere',
              database: database,
              code: code,
              unit: flow.unit || '',
              isCenter: false,
              depth: 0,
              direction: 'input',
              isBiosphere: true,
              onToggleCollapse: handleToggleCollapse,
              onNodeClick: handleNodeClick,
            },
          }

          setNodes((nds) => [...nds, newNode])

          // Add biosphere exchange and edge
          const [targetDb, targetCode] = targetNodeId.split('::')
          const flowUnit = flow.unit || 'unit'

          await api.addExchange(targetDb, targetCode, database, code, 1, 'biosphere')

          const edgeId = `${inputNodeId}->${targetNodeId}`
          const newEdge: GraphEdge = {
            id: edgeId,
            source: inputNodeId,
            target: targetNodeId,
            type: 'editable',
            animated: false,
            style: {
              stroke: '#10b981', // Green for biosphere
              strokeWidth: 2,
              strokeDasharray: '5,5', // Dashed line
            },
            label: `${(1).toFixed(2)} ${flowUnit}`,
            data: {
              amount: 1,
              unit: flowUnit,
              onAmountChange: handleAmountChange,
              onDelete: handleEdgeDelete,
            },
          }

          setEdges((eds) => [...eds, newEdge])
          console.log('Successfully added biosphere flow and node')
        } catch (err) {
          console.error('Failed to add biosphere flow:', err)
        }
      }

      setPendingConnection(null)
    },
    [
      pendingConnection,
      nodes,
      edges,
      currentProject,
      setNodes,
      setEdges,
      handleAmountChange,
      handleEdgeDelete,
      handleToggleCollapse,
      handleNodeClick,
    ]
  )

  // Handle creating standalone activity
  const handleCreateStandaloneActivity = useCallback(async () => {
    if (!selectedDatabase || !currentProject) return

    const { name, code, unit, location, productionAmount } = newActivityForm

    if (!name || !code) {
      console.error('Name and code are required')
      return
    }

    try {
      // Create activity in backend
      await api.createActivity(selectedDatabase, code, name, unit, location)

      // Update the production exchange amount if different from 1
      if (productionAmount !== 1) {
        try {
          // Get the activity detail to find the production exchange
          const detail = await api.getActivity(selectedDatabase, code)
          if (detail.exchanges.production && detail.exchanges.production.length > 0) {
            const prodExchange = detail.exchanges.production[0]
            if (prodExchange.input_key) {
              await api.updateExchange(
                selectedDatabase,
                code,
                prodExchange.input_key[0],
                prodExchange.input_key[1],
                productionAmount
              )
            }
          }
        } catch (err) {
          console.error('Failed to update production amount:', err)
        }
      }

      // Create activity object
      const newActivity: Activity = {
        key: [selectedDatabase, code],
        name,
        code,
        unit,
        location,
        database: selectedDatabase,
      }

      // Set as selected activity (this will trigger buildGraph)
      setSelectedActivity(newActivity)

      // Close dialog and reset form
      setNewActivityDialogOpen(false)
      setNewActivityForm({
        name: '',
        code: '',
        unit: 'kg',
        location: 'GLO',
        productionAmount: 1,
      })

      // Reload activities list
      const result = await api.getActivities(selectedDatabase, 0, 50000)
      setActivities(result.activities)
    } catch (err) {
      console.error('Failed to create standalone activity:', err)
      // TODO: Show error toast
    }
  }, [currentProject, selectedDatabase, newActivityForm, setActivities])


  // ============================================================================
  // AUTOLAYOUT FUNCTIONS
  // ============================================================================

  // Apply enhanced force layout with D3.js physics simulation
  const applyEnhancedForceLayout = useCallback(
    (
      layoutNodes: GraphNode[],
      layoutEdges: GraphEdge[],
      options?: {
        iterations?: number
        strength?: number
        distance?: number
        collisionRadius?: number
      }
    ): GraphNode[] => {
      // Default options
      const iterations = options?.iterations || 300
      const strength = options?.strength || -1500
      const distance = options?.distance || 300

      // Create a copy of the nodes to avoid mutating the original
      const nodesCopy = layoutNodes.map((node) => ({
        ...node,
        position: { ...node.position },
        data: { ...node.data }
      }))

      // Calculate node sizes for collision detection
      const nodeSizes = nodesCopy.map(() => {
        const width = 250
        const height = 150
        return Math.max(width, height) / 2 + 50 // Add 50px padding
      })

      // Create D3 nodes with size information FIRST
      // IMPORTANT: D3 force simulation mutates these objects, adding vx, vy, etc.
      const d3Nodes: D3Node[] = nodesCopy.map((node, i) => ({
        id: node.id,
        x: node.position.x || 0,
        y: node.position.y || 0,
        radius: nodeSizes[i],
        type: node.type,
        originalNode: node,
        index: i, // Add index for array lookup
      }))

      console.log('D3 nodes created:', d3Nodes.length)
      console.log('Sample d3Node:', d3Nodes[0])
      console.log('D3 nodes are objects?', typeof d3Nodes[0] === 'object')
      console.log('D3 nodes have id property?', Object.prototype.hasOwnProperty.call(d3Nodes[0], 'id'))

      // First phase: Strong separation to eliminate overlaps
      const initialSimulation = forceSimulation(d3Nodes)
        .force('charge', forceManyBody().strength(-3000).distanceMax(1000))
        .force(
          'collision',
          forceCollide<D3Node>()
            .radius((d) => d.radius || 150)
            .strength(1)
        )
        .force('x', forceX(500).strength(0.1))
        .force('y', forceY(500).strength(0.1))

      // Run initial separation phase
      for (let i = 0; i < 100; i++) {
        initialSimulation.tick()
      }

      // Second phase: Layout with links
      const mainSimulation = forceSimulation(d3Nodes)
        .force(
          'link',
          forceLink<D3Node, { source: D3Node; target: D3Node }>()
            .id((d) => d.id)
            .distance(distance)
            .strength(0.3)
        )
        .force('charge', forceManyBody().strength(strength).distanceMax(800))
        .force('center', forceCenter(500, 500))
        .force(
          'collision',
          forceCollide<D3Node>()
            .radius((d) => {
              // Find the node by index or id
              const nodeIndex = typeof d.index === 'number' ? d.index : d3Nodes.findIndex(n => n.id === d.id)
              return nodeSizes[nodeIndex] || 150
            })
            .strength(1)
        )
        .force('x', forceX(500).strength(0.05))
        .force('y', forceY(500).strength(0.05))

      // Create links with node references, not just IDs
      // D3 will replace string IDs with actual node references
      const d3Links: { source: D3Node; target: D3Node }[] = layoutEdges
        .map((edge) => {
          const sourceNode = d3Nodes.find(n => n.id === edge.source)
          const targetNode = d3Nodes.find(n => n.id === edge.target)

          if (!sourceNode || !targetNode) {
            console.warn(`Could not find nodes for edge ${edge.source} -> ${edge.target}`)
            return null
          }

          return {
            source: sourceNode,
            target: targetNode,
          }
        })
        .filter((link): link is { source: D3Node; target: D3Node } => link !== null) // Remove null links with type predicate

      console.log('D3 links created:', d3Links.length)
      console.log('Sample d3Link:', d3Links[0])

      // Set the links for the simulation
      ;(mainSimulation.force('link') as ForceLink<D3Node, { source: D3Node; target: D3Node }>).links(d3Links)

      // Run the main simulation
      for (let i = 0; i < iterations; i++) {
        mainSimulation.tick()
      }

      // Update the positions of the original nodes
      d3Nodes.forEach((d3Node) => {
        const node = d3Node.originalNode
        node.position = {
          x: d3Node.x,
          y: d3Node.y,
        }
      })

      // Final pass: ensure no overlaps by checking and adjusting positions
      const nodePositions = d3Nodes.map((node) => ({
        id: node.id,
        x: node.x,
        y: node.y,
        radius: node.radius,
      }))

      // Simple overlap resolution
      for (let i = 0; i < nodePositions.length; i++) {
        for (let j = i + 1; j < nodePositions.length; j++) {
          const nodeA = nodePositions[i]
          const nodeB = nodePositions[j]

          const dx = nodeB.x - nodeA.x
          const dy = nodeB.y - nodeA.y
          const distance = Math.sqrt(dx * dx + dy * dy)
          const minDistance = nodeA.radius + nodeB.radius

          // If nodes overlap
          if (distance < minDistance) {
            const overlap = minDistance - distance

            if (distance > 0) {
              const moveX = (dx / distance) * overlap * 0.55
              const moveY = (dy / distance) * overlap * 0.55

              nodesCopy[i].position.x -= moveX
              nodesCopy[i].position.y -= moveY
              nodesCopy[j].position.x += moveX
              nodesCopy[j].position.y += moveY
            } else {
              // If nodes are exactly on top of each other, move in random direction
              const angle = Math.random() * Math.PI * 2
              nodesCopy[i].position.x -= Math.cos(angle) * minDistance * 0.5
              nodesCopy[i].position.y -= Math.sin(angle) * minDistance * 0.5
              nodesCopy[j].position.x += Math.cos(angle) * minDistance * 0.5
              nodesCopy[j].position.y += Math.sin(angle) * minDistance * 0.5
            }
          }
        }
      }

      return nodesCopy
    },
    []
  )

  // Apply force-directed layout
  const applyForceDirectedLayout = useCallback(
    (layoutNodes: GraphNode[], layoutEdges: GraphEdge[], iterations = 200): GraphNode[] => {
      return applyEnhancedForceLayout(layoutNodes, layoutEdges, {
        iterations,
        strength: -1200,
        distance: 250,
        collisionRadius: 180,
      })
    },
    [applyEnhancedForceLayout]
  )

  // Apply hierarchical layout
  const applyHierarchicalLayout = useCallback((layoutNodes: GraphNode[]): GraphNode[] => {
    if (layoutNodes.length === 0) return layoutNodes

    // Create a copy of the nodes to avoid mutation issues
    const newNodes = layoutNodes.map((node) => ({
      ...node,
      position: { ...node.position },
      data: { ...node.data }
    }))

    // Build a graph representation for traversal
    const graph: Record<string, string[]> = {}
    const incomingEdges: Record<string, number> = {}

    // Initialize graph and count incoming edges
    newNodes.forEach((node) => {
      graph[node.id] = []
      incomingEdges[node.id] = 0
    })

    // Populate graph with edges using the edges array
    edges.forEach((edge) => {
      const sourceId = edge.source
      const targetId = edge.target

      if (graph[sourceId] && newNodes.some((n) => n.id === targetId)) {
        if (!graph[sourceId].includes(targetId)) {
          graph[sourceId].push(targetId)
          incomingEdges[targetId] = (incomingEdges[targetId] || 0) + 1
        }
      }
    })

    // Find root nodes (nodes with no incoming edges)
    const rootNodes = newNodes.filter((node) => incomingEdges[node.id] === 0)
    const rootsToUse = rootNodes.length > 0 ? rootNodes : [newNodes[0]]

    // Assign levels (columns) using BFS
    const nodeLevels: Record<string, number> = {}
    const queue: { id: string; level: number }[] = rootsToUse.map((node) => ({
      id: node.id,
      level: 0,
    }))

    while (queue.length > 0) {
      const current = queue.shift()
      if (!current) continue

      const { id, level } = current

      // If we've already assigned a level to this node, skip it
      if (nodeLevels[id] !== undefined) continue

      // Assign level
      nodeLevels[id] = level

      // Add children to queue with next level
      if (graph[id]) {
        graph[id].forEach((childId) => {
          queue.push({ id: childId, level: level + 1 })
        })
      }
    }

    // Organize nodes by level (column)
    const nodesByLevel = new Map<number, GraphNode[]>()
    newNodes.forEach((node) => {
      const level = nodeLevels[node.id] !== undefined ? nodeLevels[node.id] : 0
      if (!nodesByLevel.has(level)) {
        nodesByLevel.set(level, [])
      }
      nodesByLevel.get(level)?.push(node)
    })

    // Calculate positions
    const levels = Array.from(nodesByLevel.keys()).sort((a, b) => a - b)
    const levelXPositions = new Map<number, number>()

    // Calculate max level to determine total width
    const maxLevel = Math.max(...levels)
    const totalWidth = maxLevel * 400 + 100 // Total canvas width needed

    // Assign X positions in reverse order (higher levels = more left, level 0 = rightmost)
    levels.forEach((level) => {
      // Flip: level 0 (center) should be rightmost, higher levels further left
      const xPos = totalWidth - (level * 400)
      levelXPositions.set(level, xPos)
    })

    const viewportHeight = 2000
    const verticalPadding = 100
    const availableHeight = viewportHeight - verticalPadding * 2

    // Position each level
    levels.forEach((level) => {
      const nodesInLevel = nodesByLevel.get(level) || []
      const nodeCount = nodesInLevel.length
      const nodeHeight = 150
      let verticalSpacing = 80

      if (nodeCount > 1) {
        const totalHeight = nodeCount * nodeHeight
        const availableSpaceForSpacing = availableHeight - totalHeight
        const calculatedSpacing = availableSpaceForSpacing / (nodeCount - 1)
        verticalSpacing = Math.max(60, Math.min(150, calculatedSpacing))
      }

      const totalHeight = nodeCount * nodeHeight + (nodeCount - 1) * verticalSpacing
      const startY = Math.max(verticalPadding, (viewportHeight - totalHeight) / 2)
      let currentY = startY

      nodesInLevel.forEach((node) => {
        node.position = {
          x: levelXPositions.get(level)!,
          y: currentY,
        }
        currentY += nodeHeight + verticalSpacing
      })
    })

    return newNodes
  }, [edges])

  // ============================================================================
  // END AUTOLAYOUT FUNCTIONS
  // ============================================================================

  // Apply layout based on selected type
  const applyLayout = useCallback((layoutType: string) => {
    if (nodes.length === 0) {
      console.warn('No nodes to layout')
      return
    }

    console.log('=== Applying layout ===')
    console.log('Layout type:', layoutType)
    console.log('Current nodes:', nodes.length)
    console.log('Sample node before layout:', nodes[0])

    let layoutedNodes: GraphNode[] = []

    switch (layoutType) {
      case 'force':
        console.log('Applying force-directed layout')
        layoutedNodes = applyForceDirectedLayout(nodes as GraphNode[], edges as GraphEdge[])
        break
      case 'hierarchical':
        console.log('Applying hierarchical layout')
        layoutedNodes = applyHierarchicalLayout(nodes as GraphNode[])
        break
      case 'default':
      default:
        // Keep current positions (do nothing)
        setActiveLayout(layoutType)
        return
    }

    console.log('Layout complete. Layouted nodes:', layoutedNodes.length)

    if (layoutedNodes.length === 0) {
      console.error('ERROR: Layout returned no nodes!')
      return
    }

    // Log sample node after layout
    console.log('Sample node after layout:', layoutedNodes[0])
    console.log('Sample node has type?', layoutedNodes[0].type)
    console.log('Sample node has id?', layoutedNodes[0].id)
    console.log('Sample node has position?', layoutedNodes[0].position)
    console.log('Sample node has data?', layoutedNodes[0].data)

    // Update nodes
    console.log('Calling setNodes with', layoutedNodes.length, 'nodes')
    setNodes(layoutedNodes)
    setActiveLayout(layoutType)

    // Fit viewport to show all nodes after layout
    setTimeout(() => {
      fitView({ padding: 0.2, duration: 400 })
      console.log('Called fitView to adjust viewport')
    }, 50)

    console.log('=== Layout application complete ===')
  }, [nodes, edges, applyForceDirectedLayout, applyHierarchicalLayout, setNodes, fitView])

  // Handle layout change
  const handleLayoutChange = useCallback((layoutType: string) => {
    applyLayout(layoutType)
  }, [applyLayout])

  // Fetch projects on mount
  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  // Load activities when database is selected
  useEffect(() => {
    const loadActivities = async () => {
      if (!selectedDatabase || !currentProject) return

      setLoadingActivities(true)
      try {
        const result = await api.getActivities(selectedDatabase, 0, 50000)
        setActivities(result.activities)
      } catch (err) {
        console.error('Failed to load activities:', err)
      } finally {
        setLoadingActivities(false)
      }
    }

    loadActivities()
  }, [selectedDatabase, currentProject])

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
    const nodesWithHiddenInputs = new Map<string, boolean>() // Track nodes with hidden inputs

    try {
      // Calculate maximum depth needed for all layers (considering overrides)
      const maxDepth = Math.max(
        inputDepth,
        ...Array.from(nodeDepthOverrides.values())
      )
      const inputLayers: string[][] = Array.from({ length: maxDepth + 2 }, () => [])

      const createNodeId = (db: string, code: string) => `${db}::${code}`

      // Get effective depth limit for a specific node
      const getNodeDepthLimit = (nodeId: string): number => {
        return nodeDepthOverrides.get(nodeId) || inputDepth
      }

      // Recursive function to traverse inputs (upstream dependencies)
      const traverseInputs = async (
        activity: Activity,
        currentDepth: number,
        parentNodeId?: string
      ): Promise<void> => {
        const nodeId = createNodeId(activity.database, activity.code)

        // Check depth limit for parent node (if we're traversing from a parent)
        if (parentNodeId) {
          const parentDepthLimit = getNodeDepthLimit(parentNodeId)
          if (currentDepth > parentDepthLimit) {
            return
          }
        } else if (currentDepth > inputDepth) {
          return
        }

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
          if (!currentProject) return
          console.log(`Fetching activity details for: ${activity.database}::${activity.code}`)
          const detail: ActivityDetail = await api.getActivity(activity.database, activity.code)
          console.log(`Activity detail for ${activity.database}::${activity.code}:`, detail)

          // Store production exchange amount (typically there's only one)
          if (detail.exchanges.production && detail.exchanges.production.length > 0) {
            const productionExchange = detail.exchanges.production[0]
            productionAmounts.set(nodeId, productionExchange.amount)
            console.log(`Production amount for ${nodeId}: ${productionExchange.amount}`)
          }

          // Check if we're at the depth limit for this node
          const nodeDepthLimit = getNodeDepthLimit(nodeId)
          const isAtDepthLimit = currentDepth >= nodeDepthLimit

          // Check if node has any inputs (technosphere or biosphere)
          const hasTechnosphereInputs = detail.exchanges.technosphere && detail.exchanges.technosphere.length > 0
          const hasBiosphereInputs = detail.exchanges.biosphere && detail.exchanges.biosphere.length > 0
          const hasAnyInputs = hasTechnosphereInputs || hasBiosphereInputs

          // If at depth limit and has any inputs, mark as having hidden inputs
          if (isAtDepthLimit && hasAnyInputs) {
            nodesWithHiddenInputs.set(nodeId, true)
            console.log(`Node ${nodeId} at depth limit with hidden inputs`)
          }

          // Process technosphere inputs (these are the upstream dependencies)
          if (hasTechnosphereInputs) {
            console.log(
              `Found ${detail.exchanges.technosphere.length} technosphere exchanges ` +
              `for ${activity.database}::${activity.code}`
            )

            // Only process if not at depth limit
            if (!isAtDepthLimit) {
              // Process inputs normally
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
                        onDelete: handleEdgeDelete,
                      },
                    })
                  }

                  // Recursively traverse this input (pass nodeId as parent)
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
          }

          // Process biosphere flows (elementary flows - emissions, resource extractions)
          // Only show biosphere flows if we're NOT at the depth limit
          if (
            !isAtDepthLimit &&
            detail.exchanges.biosphere &&
            detail.exchanges.biosphere.length > 0
          ) {
            console.log(
              `Found ${detail.exchanges.biosphere.length} biosphere exchanges ` +
              `for ${activity.database}::${activity.code}`
            )

            for (const exchange of detail.exchanges.biosphere) {
              // Biosphere flows are leaf nodes (no upstream)
              // Create a unique ID for each biosphere flow
              const biosphereId = exchange.input_key
                ? createNodeId(exchange.input_key[0], exchange.input_key[1])
                : `biosphere::${nodeId}::${exchange.input_name.replace(/[^a-zA-Z0-9]/g, '_')}`

              const edgeId = `${biosphereId}->${nodeId}`

              // Only add if not already added
              if (!visitedEdges.has(edgeId)) {
                visitedEdges.add(edgeId)

                // Add edge from biosphere flow to current activity
                newEdges.push({
                  id: edgeId,
                  source: biosphereId,
                  target: nodeId,
                  type: 'editable',
                  animated: false,
                  style: {
                    stroke: '#10b981', // Green for biosphere
                    strokeWidth: 2,
                    strokeDasharray: '5,5', // Dashed line
                  },
                  data: {
                    amount: exchange.amount,
                    unit: exchange.unit,
                    onAmountChange: handleAmountChange,
                    onDelete: handleEdgeDelete,
                  },
                })

                // Add biosphere node if not already added
                if (!visitedNodes.has(biosphereId)) {
                  visitedNodes.add(biosphereId)

                  // Store biosphere info - use input_name for human-readable name
                  const biosphereActivity: Activity = {
                    key: exchange.input_key || ['biosphere', exchange.input_name],
                    name: exchange.input_name, // Human-readable name
                    code: exchange.input_key?.[1] || exchange.input_name,
                    unit: exchange.unit,
                    location: exchange.categories?.join(' / ') || 'Biosphere',
                    database: exchange.input_key?.[0] || 'biosphere',
                  }
                  activityInfoMap.set(biosphereId, biosphereActivity)

                  // Add to layer tracking (biosphere at depth + 1)
                  const biosphereDepth = currentDepth + 1
                  if (!inputLayers[biosphereDepth]) {
                    inputLayers[biosphereDepth] = []
                  }
                  inputLayers[biosphereDepth].push(biosphereId)

                  nodePositions.set(biosphereId, {
                    depth: biosphereDepth,
                    index: inputLayers[biosphereDepth].length - 1,
                    direction: 'input',
                  })
                }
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
      await traverseInputs(centerActivity, 0)

      // Now mark center as visited to prevent duplicate processing
      visitedNodes.add(centerNodeId)

      // Store center activity info
      activityInfoMap.set(centerNodeId, centerActivity)

      // Clear and populate node depths ref
      nodeDepthsRef.current.clear()

      // Create nodes with calculated positions
      for (const [nodeId, position] of nodePositions.entries()) {
        const [db, code] = nodeId.split('::')

        // Store node depth in ref for expand handler
        nodeDepthsRef.current.set(nodeId, position.depth)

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

        // Check if this is a biosphere node (database name contains 'biosphere')
        const isBiosphere = db.toLowerCase().includes('biosphere')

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
            hasHiddenInputs: nodesWithHiddenInputs.get(nodeId) || false,
            isBiosphere: isBiosphere,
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
          onExpand: handleNodeExpand,
        },
      }))

      setNodes(nodesWithHandlers)
      setEdges(newEdges)
    } catch (err) {
      console.error('Failed to build graph:', err)
    } finally {
      setLoadingGraph(false)
    }
  }, [
    currentProject,
    inputDepth,
    nodeDepthOverrides,
    activities,
    setNodes,
    setEdges,
    handleAmountChange,
    handleEdgeDelete,
    handleToggleCollapse,
    handleNodeClick,
    handleNodeExpand,
  ])

  const handleActivitySelect = (activityCode: string) => {
    const activity = activities.find(a => a.code === activityCode)
    if (activity) {
      setSelectedActivity(activity)
      setOpen(false)
    }
  }

  // Reset depth overrides when activity or global depth changes
  useEffect(() => {
    setNodeDepthOverrides(new Map())
  }, [selectedActivity, inputDepth])

  // Auto-build graph when activity or depth settings change
  useEffect(() => {
    if (selectedActivity) {
      buildGraph(selectedActivity)
    }
  }, [selectedActivity, inputDepth, nodeDepthOverrides, buildGraph])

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collapsedNodes])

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
      {/* Controls Row - Side by Side */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Database Selection */}
        {currentProject && (
          <div className="bg-card p-4 rounded-lg border">
            <div className="flex items-center justify-between mb-2">
              <Label className="text-sm font-medium">Database</Label>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCreateDatabaseDialogOpen(true)}
                data-testid="create-database-button"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                New
              </Button>
            </div>
            <DatabasesPanel
              databases={databases}
              selectedDatabase={selectedDatabase}
              onSelectDatabase={setSelectedDatabase}
              onDatabaseCreated={fetchDatabases}
              createDialogOpen={createDatabaseDialogOpen}
              onCreateDialogChange={setCreateDatabaseDialogOpen}
            />
          </div>
        )}

        {/* Activity Selection */}
        {selectedDatabase && (
          <div className="bg-card p-4 rounded-lg border">
            <div className="flex items-center justify-between mb-2">
              <Label htmlFor="activity-select" className="text-sm font-medium">
                Activity
              </Label>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setNewActivityDialogOpen(true)}
                data-testid="new-activity-button"
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                New
              </Button>
            </div>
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
                      {activities.map((activity) => (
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

        {/* Graph Display Settings */}
        {selectedActivity && (
          <div className="bg-card p-4 rounded-lg border">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Label htmlFor="input-depth" className="text-sm w-24 shrink-0">
                  Graph Depth:
                </Label>
                <Select
                  value={inputDepth.toString()}
                  onValueChange={(val) => setInputDepth(parseInt(val))}
                >
                  <SelectTrigger id="input-depth" data-testid="input-depth-select" className="flex-1">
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
              </div>

              {nodes.length > 0 && (
                <div className="flex items-center gap-3">
                  <Label htmlFor="layout-select" className="text-sm w-24 shrink-0">
                    Graph Layout:
                  </Label>
                  <Select
                    value={activeLayout}
                    onValueChange={handleLayoutChange}
                  >
                    <SelectTrigger id="layout-select" data-testid="layout-select" className="flex-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">Default (Manual)</SelectItem>
                      <SelectItem value="hierarchical">Hierarchical</SelectItem>
                      <SelectItem value="force">Force-Directed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Loading indicator - Floating */}
      {loadingGraph && (
        <div
          className="fixed top-20 right-6 z-50 flex items-center p-3 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800 shadow-lg"
          style={{ animation: 'fadeIn 0.2s ease-in' }}
        >
          <Loader2 className="h-4 w-4 animate-spin mr-2 text-blue-700 dark:text-blue-300" />
          <span className="text-blue-700 dark:text-blue-300 font-medium">Building Graph...</span>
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
            onConnectEnd={onConnectEnd}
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
              <div className="pt-2 border-t text-xs space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-0.5 bg-slate-400"></div>
                  <span>Technosphere</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-0.5 bg-green-500" style={{ borderTop: '2px dashed' }}></div>
                  <span className="text-green-700">Biosphere</span>
                </div>
              </div>
              <div className="pt-2 border-t text-xs text-muted-foreground">
                <div>Inputs (Upstream) →</div>
                <div className="text-xs text-muted-foreground mt-1">
                  Scroll to pan • Pinch to zoom
                </div>
              </div>
            </Panel>
          </ReactFlow>
        </div>
      )}

      {/* Activity Detail Sheet */}
      <ActivityDetailSheet
        activity={selectedNodeDetail}
        isOpen={detailSheetOpen}
        onClose={() => {
          setDetailSheetOpen(false)
          setSelectedNodeDetail(null)
        }}
        onActivityUpdate={(updated) => {
          setSelectedNodeDetail(updated)
          // Optionally rebuild graph to reflect changes
          if (selectedActivity) {
            buildGraph(selectedActivity)
          }
        }}
      />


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
        onSelectBiosphereFlow={handleSelectBiosphereFlow}
        databases={databases}
        sourceNodeId={pendingConnection?.sourceNodeId || null}
      />

      {/* New Activity Dialog */}
      <Dialog open={newActivityDialogOpen} onOpenChange={setNewActivityDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create New Activity</DialogTitle>
            <DialogDescription>
              Create a new activity to visualize in the graph
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="new-activity-name">Name *</Label>
              <Input
                id="new-activity-name"
                placeholder="e.g. Electricity production, wind"
                value={newActivityForm.name}
                onChange={(e) =>
                  setNewActivityForm({ ...newActivityForm, name: e.target.value })
                }
                data-testid="new-activity-name-input"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-activity-code">Code *</Label>
              <Input
                id="new-activity-code"
                placeholder="e.g. elec_wind_001"
                value={newActivityForm.code}
                onChange={(e) =>
                  setNewActivityForm({ ...newActivityForm, code: e.target.value })
                }
                data-testid="new-activity-code-input"
              />
              <p className="text-xs text-muted-foreground">
                Unique identifier for this activity
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="new-activity-production">Production Amount *</Label>
                <Input
                  id="new-activity-production"
                  type="number"
                  step="0.01"
                  min="0"
                  value={newActivityForm.productionAmount}
                  onChange={(e) =>
                    setNewActivityForm({
                      ...newActivityForm,
                      productionAmount: parseFloat(e.target.value) || 1,
                    })
                  }
                  data-testid="new-activity-production-input"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-activity-unit">Unit *</Label>
                <Input
                  id="new-activity-unit"
                  placeholder="e.g. kg, kWh"
                  value={newActivityForm.unit}
                  onChange={(e) =>
                    setNewActivityForm({ ...newActivityForm, unit: e.target.value })
                  }
                  data-testid="new-activity-unit-input"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-activity-location">Location</Label>
              <Input
                id="new-activity-location"
                placeholder="e.g. GLO, US, CH"
                value={newActivityForm.location}
                onChange={(e) =>
                  setNewActivityForm({ ...newActivityForm, location: e.target.value })
                }
                data-testid="new-activity-location-input"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setNewActivityDialogOpen(false)
                setNewActivityForm({
                  name: '',
                  code: '',
                  unit: 'kg',
                  location: 'GLO',
                  productionAmount: 1,
                })
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateStandaloneActivity}
              disabled={!newActivityForm.name || !newActivityForm.code}
              data-testid="create-activity-button"
            >
              Create Activity
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Wrapper component that provides ReactFlowProvider
export function ActivityGraph() {
  return (
    <ReactFlowProvider>
      <ActivityGraphInner />
    </ReactFlowProvider>
  )
}

export default ActivityGraph
