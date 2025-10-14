// @ts-nocheck - React Flow type compatibility issues
import React, { useCallback, useState, useRef } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  Panel,
  BackgroundVariant,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Plus, Search, Save, Download, Trash2, Package } from 'lucide-react'
import { ActivityNode } from './components/ActivityNode'
import { GroupedActivityNode } from './components/GroupedActivityNode'
import { SearchDialog } from './components/SearchDialog'
import { NodePropertiesPanel } from './components/NodePropertiesPanel'
import { GroupDialog } from './components/GroupDialog'
import { CompositionModal } from './components/CompositionModal'
import { api } from '@/services/api'
import type { Activity } from '@/types/api'

// Custom node types
const nodeTypes = {
  activity: ActivityNode,
  grouped: GroupedActivityNode,
}

interface ActivityNodeData {
  activity: Activity
  amount: number
  label: string
}

type ReactFlowNode = {
  id: string
  type?: string
  position: { x: number; y: number }
  data: ActivityNodeData
  selected?: boolean
}

type ReactFlowEdge = {
  id: string
  source: string
  target: string
  type?: string
  animated?: boolean
  label?: string
  style?: Record<string, any>
  selected?: boolean
}

type Connection = {
  source: string | null
  target: string | null
  sourceHandle?: string | null
  targetHandle?: string | null
}

export const BrowserV4: React.FC = () => {
  const [nodes, setNodes, onNodesChange] = useNodesState<ReactFlowNode>([])
  const [edges, setEdges, onEdgesChange] = useEdgesState<ReactFlowEdge>([])
  const [showSearchDialog, setShowSearchDialog] = useState(false)
  const [selectedNode, setSelectedNode] = useState<ReactFlowNode | null>(null)
  const [selectedNodes, setSelectedNodes] = useState<Set<string>>(new Set())
  const [showGroupDialog, setShowGroupDialog] = useState(false)
  const [showCompositionModal, setShowCompositionModal] = useState(false)
  const [compositionActivity, setCompositionActivity] = useState<Activity | null>(null)
  const [compositionNodeId, setCompositionNodeId] = useState<string | null>(null)
  const reactFlowWrapper = useRef<HTMLDivElement>(null)
  const [reactFlowInstance, setReactFlowInstance] = useState<any>(null)

  // Handle connection between nodes (creates exchange relationship)
  const onConnect = useCallback(
    (connection: Connection) => {
      console.log('BrowserV4: Connection attempt:', connection)
      const edge: ReactFlowEdge = {
        id: `${connection.source}-${connection.target}`,
        source: connection.source!,
        target: connection.target!,
        type: 'smoothstep',
        animated: true,
        label: '1.0',
        style: { stroke: '#3b82f6', strokeWidth: 2 },
      }
      console.log('BrowserV4: Creating edge:', edge)
      setEdges((eds) => {
        const newEdges = addEdge(edge, eds)
        console.log('BrowserV4: Edges updated, count:', newEdges.length)
        return newEdges
      })
    },
    [setEdges]
  )

  // Add a new activity node to the canvas
  const addActivityNode = useCallback(
    (activity: Activity) => {
      console.log('BrowserV4: Adding activity node:', activity)

      // Calculate position - stagger nodes vertically and horizontally
      const position = {
        x: 100 + (nodes.length % 3) * 350,
        y: 100 + Math.floor(nodes.length / 3) * 200
      }

      const newNode: ReactFlowNode = {
        id: `${activity.database}-${activity.code}-${Date.now()}`,
        type: 'activity',
        position,
        data: {
          activity,
          amount: 1.0,
          label: activity.name,
        },
      }

      console.log('BrowserV4: New node created:', newNode)
      setNodes((nds) => {
        console.log('BrowserV4: Current nodes:', nds.length, '-> Adding new node')
        return [...nds, newNode]
      })
      setShowSearchDialog(false)
    },
    [nodes.length, setNodes]
  )

  // Handle node click for property editing and multi-selection
  const onNodeClick = useCallback((event: React.MouseEvent, node: ReactFlowNode) => {
    if (event.shiftKey || event.ctrlKey || event.metaKey) {
      // Multi-select mode
      setSelectedNodes((prev) => {
        const newSet = new Set(prev)
        if (newSet.has(node.id)) {
          newSet.delete(node.id)
        } else {
          newSet.add(node.id)
        }
        return newSet
      })
    } else {
      // Single select mode - clear multi-selection
      setSelectedNodes(new Set())

      // If it's a grouped activity, show composition modal
      if (node.type === 'grouped') {
        setCompositionActivity(node.data.activity)
        setCompositionNodeId(node.id)
        setShowCompositionModal(true)
      } else {
        setSelectedNode(node)
      }
    }
  }, [])

  // Update node data
  const updateNodeData = useCallback(
    (nodeId: string, updates: Partial<ActivityNodeData>) => {
      setNodes((nds) =>
        nds.map((node) =>
          node.id === nodeId
            ? { ...node, data: { ...node.data, ...updates } }
            : node
        )
      )
    },
    [setNodes]
  )

  // Update edge label (amount)
  const updateEdgeLabel = useCallback(
    (edgeId: string, newLabel: string) => {
      setEdges((eds) =>
        eds.map((edge) =>
          edge.id === edgeId ? { ...edge, label: newLabel } : edge
        )
      )
    },
    [setEdges]
  )

  // Delete selected nodes/edges
  const deleteSelected = useCallback(() => {
    setNodes((nds) => nds.filter((node) => !node.selected))
    setEdges((eds) => eds.filter((edge) => !edge.selected))
    setSelectedNode(null)
  }, [setNodes, setEdges])

  // Group selected activities into a new activity
  const groupSelectedActivities = useCallback(() => {
    if (selectedNodes.size < 2) {
      alert('Please select at least 2 activities to group (Shift+Click to select multiple)')
      return
    }
    setShowGroupDialog(true)
  }, [selectedNodes])

  // Handle grouped activity creation
  const handleGroupCreated = useCallback(
    (groupActivity: Activity) => {
      console.log('BrowserV4: Grouped activity created, adding to canvas:', groupActivity)

      // Calculate position for the new grouped activity node
      const position = {
        x: 100 + (nodes.length % 3) * 350,
        y: 100 + Math.floor(nodes.length / 3) * 200,
      }

      const newNodeId = `${groupActivity.database}-${groupActivity.code}-${Date.now()}`
      const newNode: ReactFlowNode = {
        id: newNodeId,
        type: 'grouped', // Use the special grouped node type
        position,
        data: {
          activity: groupActivity,
          amount: 1.0,
          label: groupActivity.name,
        },
      }

      console.log('BrowserV4: New grouped node created:', newNode)

      // Get the components from the activity
      const components = (groupActivity as any)._components || []

      // Create edges from component nodes to the grouped node
      const newEdges: ReactFlowEdge[] = []

      nodes.forEach((node) => {
        const component = components.find(
          (c: any) => c.database === node.data.activity.database && c.code === node.data.activity.code
        )

        if (component) {
          const edgeId = `${node.id}-${newNodeId}`
          const amount = component.amount || 1.0

          newEdges.push({
            id: edgeId,
            source: node.id,
            target: newNodeId,
            type: 'smoothstep',
            animated: true,
            label: amount.toString(),
            style: {
              stroke: '#10b981', // green for component flows
              strokeWidth: Math.max(2, Math.min(10, amount * 2)) // Scale width by amount
            },
          })

          console.log(`BrowserV4: Created edge from ${node.id} to ${newNodeId} with amount ${amount}`)
        }
      })

      // Update state with new node and edges
      setNodes((nds) => [...nds, newNode])
      setEdges((eds) => [...eds, ...newEdges])

      // Clear selection after grouping
      setSelectedNodes(new Set())
      setShowGroupDialog(false)
    },
    [nodes, setNodes, setEdges]
  )

  // Handle saving flow amounts for a grouped activity
  const handleSaveFlows = useCallback(
    (nodeId: string, amounts: Record<string, number>) => {
      console.log('BrowserV4: Saving flow amounts for node', nodeId, amounts)

      // Update the node's activity data
      setNodes((nds) =>
        nds.map((node) => {
          if (node.id === nodeId && node.type === 'grouped') {
            // Update the component amounts in the activity data
            const updatedActivity = { ...node.data.activity }
            const components = ((updatedActivity as any)._components || []).map(
              (comp: any) => {
                const key = `${comp.database}-${comp.code}`
                return {
                  ...comp,
                  amount: amounts[key] || comp.amount || 1.0,
                }
              }
            )
            ;(updatedActivity as any)._components = components

            return {
              ...node,
              data: {
                ...node.data,
                activity: updatedActivity,
              },
            }
          }
          return node
        })
      )

      // Update the edges connected to this grouped node to reflect new amounts
      setEdges((eds) =>
        eds.map((edge) => {
          if (edge.target === nodeId) {
            // Find the source node to get its activity info
            const sourceNode = nodes.find((n) => n.id === edge.source)
            if (sourceNode) {
              const key = `${sourceNode.data.activity.database}-${sourceNode.data.activity.code}`
              const newAmount = amounts[key]

              if (newAmount !== undefined) {
                return {
                  ...edge,
                  label: newAmount.toString(),
                  style: {
                    ...edge.style,
                    strokeWidth: Math.max(2, Math.min(10, newAmount * 2)), // Scale width by amount
                  },
                }
              }
            }
          }
          return edge
        })
      )

      // TODO: Call backend API to update the activity in the database
      // await api.updateGroupedActivity(nodeId, amounts)
    },
    [nodes, setNodes, setEdges]
  )

  // Export the flow as JSON
  const exportFlow = useCallback(() => {
    const flow = {
      nodes: nodes.map((node) => ({
        id: node.id,
        type: node.type,
        position: node.position,
        data: node.data,
      })),
      edges: edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: edge.label,
      })),
    }

    const blob = new Blob([JSON.stringify(flow, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `activity-flow-${Date.now()}.json`
    link.click()
    URL.revokeObjectURL(url)
  }, [nodes, edges])

  // Save flow to backend (create a new modular activity)
  const saveFlow = useCallback(async () => {
    if (nodes.length === 0) {
      alert('Add some activities to the canvas first!')
      return
    }

    // Find the root node (node with no incoming edges)
    const nodesWithIncoming = new Set(edges.map((e) => e.target))
    const rootNode = nodes.find((n) => !nodesWithIncoming.has(n.id))

    if (!rootNode) {
      alert('Please designate a root activity (the main output)')
      return
    }

    try {
      // Create a new activity based on the flow
      const newActivityName = prompt('Enter name for the new modular activity:')
      if (!newActivityName) return

      // TODO: Implement backend endpoint to create modular activity from flow
      alert(
        `Flow saved! (Backend integration pending)\n\nRoot: ${rootNode.data.activity.name}\nTotal nodes: ${nodes.length}\nTotal connections: ${edges.length}`
      )
    } catch (error) {
      console.error('Failed to save flow:', error)
      alert('Failed to save flow. See console for details.')
    }
  }, [nodes, edges])

  return (
    <div className="h-full w-full flex flex-col">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            Browser v4: Activity Composer
          </h1>
          <p className="text-sm text-gray-600 mt-0.5">
            Group activities from biosphere and ecoinvent to create modular processes
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowSearchDialog(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition"
          >
            <Plus className="w-4 h-4" />
            Add Activity
          </button>
          <button
            onClick={groupSelectedActivities}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition"
            disabled={selectedNodes.size < 2}
          >
            <Package className="w-4 h-4" />
            Group Selected ({selectedNodes.size})
          </button>
          <button
            onClick={exportFlow}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition"
            disabled={nodes.length === 0}
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <button
            onClick={deleteSelected}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition"
          >
            <Trash2 className="w-4 h-4" />
            Delete Selected
          </button>
        </div>
      </div>

      {/* React Flow Canvas */}
      <div className="flex-1 relative" ref={reactFlowWrapper}>
        <ReactFlow
          nodes={nodes.map((node) => ({
            ...node,
            data: {
              ...node.data,
              isMultiSelected: selectedNodes.has(node.id),
            },
          }))}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onInit={setReactFlowInstance}
          nodeTypes={nodeTypes}
          fitView
          attributionPosition="bottom-left"
          defaultEdgeOptions={{
            type: 'smoothstep',
            animated: true,
          }}
          connectionLineStyle={{ stroke: '#3b82f6', strokeWidth: 2 }}
          connectionLineType="smoothstep"
        >
          <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
          <Controls />
          <MiniMap
            nodeColor={(node) => {
              if (node.selected) return '#3b82f6'
              return '#94a3b8'
            }}
            maskColor="rgba(0, 0, 0, 0.1)"
          />

          {/* Floating Toolbar */}
          <Panel position="top-center" className="bg-white rounded-lg shadow-lg p-2 flex gap-2">
            <button
              onClick={() => setShowSearchDialog(true)}
              className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded transition text-sm"
              title="Add Activity (Ctrl+A)"
            >
              <Search className="w-4 h-4" />
              Search & Add
            </button>
          </Panel>

          {/* Instructions Panel */}
          {nodes.length === 0 && (
            <Panel position="top-center" className="mt-20">
              <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-6 max-w-md">
                <h3 className="text-lg font-semibold text-blue-900 mb-2">
                  🎨 Welcome to the Graphical Designer!
                </h3>
                <div className="space-y-2 text-sm text-blue-800">
                  <p>
                    <strong>1. Add Activities:</strong> Search and add activities from
                    biosphere or ecoinvent databases
                  </p>
                  <p>
                    <strong>2. Multi-Select:</strong> Hold Shift/Ctrl/Cmd and click to
                    select multiple activities
                  </p>
                  <p>
                    <strong>3. Group Activities:</strong> Click "Group Selected" to create
                    a new modular activity
                  </p>
                  <p>
                    <strong>4. Define Flows:</strong> Click grouped activities to view
                    composition and define flows
                  </p>
                  <p className="text-xs text-amber-700 pt-2 border-t border-blue-200">
                    ⚠️ Biosphere and ecoinvent databases are read-only. New activities
                    are saved to user databases.
                  </p>
                </div>
              </div>
            </Panel>
          )}
        </ReactFlow>
      </div>

      {/* Search Dialog */}
      <SearchDialog
        isOpen={showSearchDialog}
        onClose={() => setShowSearchDialog(false)}
        onSelectActivity={addActivityNode}
      />

      {/* Group Dialog */}
      <GroupDialog
        isOpen={showGroupDialog}
        onClose={() => setShowGroupDialog(false)}
        selectedActivities={nodes
          .filter((n) => selectedNodes.has(n.id))
          .map((n) => n.data.activity)}
        onGroupCreated={handleGroupCreated}
      />

      {/* Composition Modal */}
      {compositionActivity && compositionNodeId && (
        <CompositionModal
          isOpen={showCompositionModal}
          onClose={() => {
            setShowCompositionModal(false)
            setCompositionActivity(null)
            setCompositionNodeId(null)
          }}
          groupedActivity={compositionActivity}
          groupedNodeId={compositionNodeId}
          edges={edges}
          nodes={nodes}
          onSaveFlows={(amounts) => handleSaveFlows(compositionNodeId, amounts)}
        />
      )}

      {/* Node Properties Panel */}
      {selectedNode && (
        <NodePropertiesPanel
          node={selectedNode}
          edges={edges}
          onClose={() => setSelectedNode(null)}
          onUpdateNode={updateNodeData}
          onUpdateEdge={updateEdgeLabel}
        />
      )}
    </div>
  )
}
