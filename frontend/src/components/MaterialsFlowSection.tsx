/**
 * Materials Flow Section Component
 *
 * Features:
 * - Two-column grid layout matching eaternity-dashboard design
 * - Table layout with dashed borders
 * - Dropdown search panels with absolute positioning
 * - Biosphere flow category separator rows
 * - Edit mode with add/delete exchange functionality
 */

import { useState, useEffect, useMemo, useCallback } from 'react'
import { ChevronRight, Package, TreePine, Plus, X, Loader2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { ExchangesByType, ExchangeCreate, Activity } from '@/types/api'
import { api } from '@/services/api'
import { ExchangesSideBySideGrid } from './ExchangesSideBySideGrid'
import { formatExchangeAmount } from '@/utils/formatNumber'

// Extended Exchange type with all fields that may come from backend
interface ExchangeDisplay {
  amount: number
  unit: string
  name?: string
  input_name?: string
  input_key?: [string, string] | null
  location?: string
  input_location?: string
  input_database?: string
  input_code?: string
  categories?: string[]
  type?: string
}

interface MaterialsFlowSectionProps {
  exchanges: ExchangesByType
  isCollapsed: boolean
  onToggle: () => void
  activityDatabase: string
  activityCode: string
  onAddExchange?: (exchange: ExchangeCreate) => Promise<void>
  onDeleteExchange?: (inputDatabase: string, inputCode: string) => Promise<void>
  onUpdateExchange?: (inputDatabase: string, inputCode: string, amount: number) => Promise<void>
  isEditable?: boolean
}

export function MaterialsFlowSection({
  exchanges,
  onToggle,
  onAddExchange,
  onDeleteExchange,
  onUpdateExchange,
  isEditable = false
}: MaterialsFlowSectionProps) {
  const [inputCollapsed] = useState(false)
  const [outputCollapsed] = useState(false)
  // Separate search states for input and output popovers
  const [showInputSearch, setShowInputSearch] = useState(false)
  const [showOutputSearch, setShowOutputSearch] = useState(false)
  const [inputSearchQuery, setInputSearchQuery] = useState('')
  const [outputSearchQuery, setOutputSearchQuery] = useState('')
  // Legacy state for table view modal
  const [showSearch, setShowSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMaterialType, setSelectedMaterialType] = useState<'input' | 'output'>('input')
  const [showBiosphereOnly, setShowBiosphereOnly] = useState(false)
  const [inputSearchResults, setInputSearchResults] = useState<Activity[]>([])
  const [outputSearchResults, setOutputSearchResults] = useState<Activity[]>([])
  const [searchResults, setSearchResults] = useState<Activity[]>([])
  const [isInputSearching, setIsInputSearching] = useState(false)
  const [isOutputSearching, setIsOutputSearching] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [deletingExchange, setDeletingExchange] = useState<string | null>(null)
  const [editingAmounts, setEditingAmounts] = useState<Record<string, string>>({})

  // Debounced search for input popover (grid view)
  useEffect(() => {
    if (inputSearchQuery.length < 2) {
      setInputSearchResults([])
      return
    }

    const timer = setTimeout(async () => {
      setIsInputSearching(true)
      try {
        const results = await api.searchActivities(inputSearchQuery, 50)
        setInputSearchResults(results)
      } catch (error) {
        console.error('Input search failed:', error)
        setInputSearchResults([])
      } finally {
        setIsInputSearching(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [inputSearchQuery])

  // Debounced search for output popover (grid view)
  useEffect(() => {
    if (outputSearchQuery.length < 2) {
      setOutputSearchResults([])
      return
    }

    const timer = setTimeout(async () => {
      setIsOutputSearching(true)
      try {
        const results = await api.searchActivities(outputSearchQuery, 50)
        setOutputSearchResults(results)
      } catch (error) {
        console.error('Output search failed:', error)
        setOutputSearchResults([])
      } finally {
        setIsOutputSearching(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [outputSearchQuery])

  // Debounced search for table view modal
  useEffect(() => {
    if (searchQuery.length < 2) {
      setSearchResults([])
      return
    }

    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const results = await api.searchActivities(searchQuery, 50)
        setSearchResults(results)
      } catch (error) {
        console.error('Search failed:', error)
        setSearchResults([])
      } finally {
        setIsSearching(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery])

  // Determine input materials (technosphere + biosphere)
  const inputMaterials = useMemo(() => {
    return [...exchanges.technosphere, ...exchanges.biosphere]
  }, [exchanges.technosphere, exchanges.biosphere])

  // Determine output materials (production flows)
  const outputMaterials = useMemo(() => {
    return exchanges.production
  }, [exchanges.production])

  // Helper function to get exchange name
  const getExchangeName = (ex: ExchangeDisplay): string => {
    return ex.name || ex.input_name || 'Unknown'
  }

  // Get exchange ID for tracking delete state
  const getExchangeId = (ex: ExchangeDisplay): string => {
    const inputDb = ex.input_database || (ex.input_key ? ex.input_key[0] : '')
    const inputCode = ex.input_code || (ex.input_key ? ex.input_key[1] : '')
    return `${inputDb}:${inputCode}`
  }

  // Determine if exchange is biosphere
  const isBiosphereExchange = useCallback((ex: ExchangeDisplay): boolean => {
    // Check if it's in the biosphere array
    return exchanges.biosphere.some(bioEx => getExchangeId(bioEx as ExchangeDisplay) === getExchangeId(ex))
  }, [exchanges.biosphere])

  // Handler for deleting exchange
  const handleDeleteExchange = async (ex: ExchangeDisplay) => {
    if (!onDeleteExchange) return

    console.log('[MaterialsFlowSection] Attempting to delete exchange:', ex)

    const inputDb = ex.input_database || (ex.input_key ? ex.input_key[0] : '')
    const inputCode = ex.input_code || (ex.input_key ? ex.input_key[1] : '')

    console.log('[MaterialsFlowSection] Extracted:', { inputDb, inputCode, input_key: ex.input_key })

    if (!inputDb || !inputCode) {
      console.error('Cannot delete exchange: missing input_key information', ex)
      alert('Cannot delete exchange: missing identification information. This may be a production exchange that cannot be deleted.')
      return
    }

    if (!confirm(`Delete exchange "${getExchangeName(ex)}"?`)) {
      return
    }

    const exchangeId = `${inputDb}:${inputCode}`
    setDeletingExchange(exchangeId)

    try {
      console.log('[MaterialsFlowSection] Calling onDeleteExchange with:', { inputDb, inputCode })
      await onDeleteExchange(inputDb, inputCode)
      console.log('[MaterialsFlowSection] Delete successful')
    } catch (error: unknown) {
      console.error('Failed to delete exchange:', error)
      // Extract meaningful error message from API response
      const errorMessage = (error as { response?: { data?: { detail?: string } }; message?: string })?.response?.data?.detail
        || (error as { message?: string })?.message
        || String(error)
      alert(`Failed to delete exchange: ${errorMessage}`)
    } finally {
      setDeletingExchange(null)
    }
  }

  // Handler for adding from search (grid view popovers)
  const handleAddMaterial = async (activity: Activity, type: 'input' | 'output') => {
    if (!onAddExchange) return

    try {
      const exchangeType = type === 'input'
        ? (showBiosphereOnly ? 'biosphere' : 'technosphere')
        : 'production'

      const exchange: ExchangeCreate = {
        input_database: activity.database,
        input_code: activity.code,
        amount: 1.0,
        type: exchangeType as 'technosphere' | 'biosphere' | 'production',
        unit: activity.unit
      }

      await onAddExchange(exchange)

      // Reset and close the appropriate popover
      if (type === 'input') {
        setInputSearchQuery('')
        setInputSearchResults([])
        setShowInputSearch(false)
      } else {
        setOutputSearchQuery('')
        setOutputSearchResults([])
        setShowOutputSearch(false)
      }
    } catch (error) {
      console.error('Failed to add exchange:', error)
      alert('Failed to add exchange. See console for details.')
    }
  }

  // Handler for adding from search (table view modal) - legacy
  const handleAddMaterialTableView = async (activity: Activity, type: 'input' | 'output') => {
    if (!onAddExchange) return

    try {
      const exchangeType = type === 'input'
        ? (showBiosphereOnly ? 'biosphere' : 'technosphere')
        : 'production'

      const exchange: ExchangeCreate = {
        input_database: activity.database,
        input_code: activity.code,
        amount: 1.0,
        type: exchangeType as 'technosphere' | 'biosphere' | 'production',
        unit: activity.unit
      }

      await onAddExchange(exchange)

      // Reset and close
      setSearchQuery('')
      setSearchResults([])
      setShowSearch(false)
    } catch (error) {
      console.error('Failed to add exchange:', error)
      alert('Failed to add exchange. See console for details.')
    }
  }

  // Handler for updating exchange amount
  const handleUpdateAmount = async (ex: ExchangeDisplay) => {
    if (!onUpdateExchange) return

    const exchangeId = getExchangeId(ex)
    const newAmount = editingAmounts[exchangeId]

    if (!newAmount || newAmount === ex.amount.toString()) {
      // No change, just clear editing state
      setEditingAmounts(prev => {
        const updated = { ...prev }
        delete updated[exchangeId]
        return updated
      })
      return
    }

    const inputDb = ex.input_database || (ex.input_key ? ex.input_key[0] : '')
    const inputCode = ex.input_code || (ex.input_key ? ex.input_key[1] : '')

    if (!inputDb || !inputCode) {
      console.error('Cannot update exchange: missing input_key information')
      return
    }

    try {
      await onUpdateExchange(inputDb, inputCode, parseFloat(newAmount))
      // Clear editing state on success
      setEditingAmounts(prev => {
        const updated = { ...prev }
        delete updated[exchangeId]
        return updated
      })
    } catch (error) {
      console.error('Failed to update exchange amount:', error)
      alert('Failed to update amount. See console for details.')
    }
  }

  // Sort materials: technosphere first, then biosphere
  const sortedInputMaterials = useMemo(() => {
    return [...inputMaterials].sort((a, b) => {
      const aIsBio = isBiosphereExchange(a as ExchangeDisplay)
      const bIsBio = isBiosphereExchange(b as ExchangeDisplay)

      if (aIsBio !== bIsBio) {
        return aIsBio ? 1 : -1 // technosphere before biosphere
      }

      return getExchangeName(a as ExchangeDisplay).localeCompare(getExchangeName(b as ExchangeDisplay))
    })
  }, [inputMaterials, isBiosphereExchange])

  // Handler for removing exchange from canvas grid
  const handleRemoveExchangeFromGrid = async (type: 'input' | 'output', index: number) => {
    // For input: combined technosphere + biosphere array
    // For output: production array
    const exchangeArray = type === 'input' ? inputMaterials : outputMaterials
    const exchange = exchangeArray[index] as ExchangeDisplay
    await handleDeleteExchange(exchange)
  }

  // Handler for updating exchange from canvas grid
  const handleUpdateExchangeFromGrid = async (type: 'input' | 'output', index: number, field: 'amount' | 'unit', value: string | number) => {
    if (!onUpdateExchange) return

    // For input: combined technosphere + biosphere array
    // For output: production array
    const exchangeArray = type === 'input' ? inputMaterials : outputMaterials
    const exchange = exchangeArray[index] as ExchangeDisplay

    console.log('handleUpdateExchangeFromGrid called:', {
      type,
      index,
      field,
      value,
      exchange,
      inputMaterials: inputMaterials.length,
      outputMaterials: outputMaterials.length
    })

    const inputDb = exchange.input_database || (exchange.input_key ? exchange.input_key[0] : '')
    const inputCode = exchange.input_code || (exchange.input_key ? exchange.input_key[1] : '')

    console.log('Extracted database and code:', { inputDb, inputCode })

    if (!inputDb || !inputCode) {
      console.error('Cannot update exchange: missing input_key information', { exchange })
      return
    }

    // Currently we only support amount updates through the backend API
    if (field === 'amount' && typeof value === 'number') {
      try {
        console.log('Calling onUpdateExchange:', { inputDb, inputCode, value })
        await onUpdateExchange(inputDb, inputCode, value)
        console.log('onUpdateExchange succeeded')
      } catch (error) {
        console.error('Failed to update exchange amount:', error)
        alert('Failed to update amount. See console for details.')
      }
    } else if (field === 'unit') {
      // Unit updates would need a separate backend endpoint
      console.warn('Unit updates are not yet supported by the backend API')
    }
  }

  // Canvas grid view only
  return (
    <ExchangesSideBySideGrid
      exchanges={exchanges}
      onRemoveExchange={isEditable ? handleRemoveExchangeFromGrid : undefined}
      onUpdateExchange={isEditable ? handleUpdateExchangeFromGrid : undefined}
      isEditable={isEditable}
      // Input search state and handlers
      showInputSearch={showInputSearch}
      inputSearchQuery={inputSearchQuery}
      inputSearchResults={inputSearchResults}
      onInputSearchChange={setInputSearchQuery}
      onInputSearchOpenChange={setShowInputSearch}
      // Output search state and handlers
      showOutputSearch={showOutputSearch}
      outputSearchQuery={outputSearchQuery}
      outputSearchResults={outputSearchResults}
      onOutputSearchChange={setOutputSearchQuery}
      onOutputSearchOpenChange={setShowOutputSearch}
      // Shared state
      showBiosphereOnly={showBiosphereOnly}
      onBiosphereToggle={setShowBiosphereOnly}
      isSearching={isInputSearching || isOutputSearching}
      onAddMaterial={handleAddMaterial}
    />
  )
}

