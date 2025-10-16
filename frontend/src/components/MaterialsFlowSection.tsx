/**
 * Materials Flow Section Component
 *
 * Features:
 * - Two-column grid layout matching eaternity-dashboard design
 * - Dropdown search panels with absolute positioning
 * - Biosphere flow category separator rows
 * - Edit mode with add/delete exchange functionality
 */

import { useState, useEffect, useMemo } from 'react'
import type { ExchangesByType, ExchangeCreate, Activity } from '@/types/api'
import { api } from '@/services/api'
import { ExchangesSideBySideGrid } from './ExchangesSideBySideGrid'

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
  activityDatabase: string
  activityCode: string
  onAddExchange?: (exchange: ExchangeCreate) => Promise<void>
  onDeleteExchange?: (inputDatabase: string, inputCode: string) => Promise<void>
  onUpdateExchange?: (inputDatabase: string, inputCode: string, amount: number) => Promise<void>
  isEditable?: boolean
}

export function MaterialsFlowSection({
  exchanges,
  onAddExchange,
  onDeleteExchange,
  onUpdateExchange,
  isEditable = false
}: MaterialsFlowSectionProps) {
  // Search states for input and output popovers
  const [showInputSearch, setShowInputSearch] = useState(false)
  const [showOutputSearch, setShowOutputSearch] = useState(false)
  const [inputSearchQuery, setInputSearchQuery] = useState('')
  const [outputSearchQuery, setOutputSearchQuery] = useState('')
  const [showBiosphereOnly, setShowBiosphereOnly] = useState(false)
  const [inputSearchResults, setInputSearchResults] = useState<Activity[]>([])
  const [outputSearchResults, setOutputSearchResults] = useState<Activity[]>([])
  const [isInputSearching, setIsInputSearching] = useState(false)
  const [isOutputSearching, setIsOutputSearching] = useState(false)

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

  // Determine input materials (technosphere + biosphere)
  const inputMaterials = useMemo(() => {
    return [...exchanges.technosphere, ...exchanges.biosphere]
  }, [exchanges.technosphere, exchanges.biosphere])

  // Determine output materials (production flows)
  const outputMaterials = useMemo(() => {
    return exchanges.production
  }, [exchanges.production])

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

  // Handler for removing exchange from canvas grid
  const handleRemoveExchangeFromGrid = async (type: 'input' | 'output', index: number) => {
    if (!onDeleteExchange) return

    const exchangeArray = type === 'input' ? inputMaterials : outputMaterials
    const exchange = exchangeArray[index] as ExchangeDisplay

    const inputDb = exchange.input_database || (exchange.input_key ? exchange.input_key[0] : '')
    const inputCode = exchange.input_code || (exchange.input_key ? exchange.input_key[1] : '')

    if (!inputDb || !inputCode) {
      console.error('Cannot delete exchange: missing input_key information', exchange)
      return
    }

    try {
      await onDeleteExchange(inputDb, inputCode)
    } catch (error) {
      console.error('Failed to delete exchange:', error)
      alert('Failed to delete exchange. See console for details.')
    }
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
