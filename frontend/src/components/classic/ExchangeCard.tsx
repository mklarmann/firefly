import React from 'react'
import type { Exchange } from '../../types/api'

interface ExchangeCardProps {
  exchange: Exchange
  type: 'production' | 'technosphere' | 'biosphere'
  isPinned: boolean
  onAmountChange?: (newAmount: number) => void
}

const colorClasses = {
  production: {
    bg: 'bg-green-50',
    border: 'border-green-200',
    badge: 'bg-green-700',
    input: 'border-green-300 focus:ring-green-500',
  },
  technosphere: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    badge: 'bg-blue-700',
    input: 'border-blue-300 focus:ring-blue-500',
  },
  biosphere: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    badge: 'bg-amber-700',
    input: 'border-amber-300 focus:ring-amber-500',
  },
}

export const ExchangeCard: React.FC<ExchangeCardProps> = ({
  exchange,
  type,
  isPinned,
  onAmountChange,
}) => {
  const colors = colorClasses[type]

  return (
    <div className={`${colors.bg} ${colors.border} border rounded-lg p-3`}>
      <div className="flex items-start justify-between">
        <p className="font-medium text-sm flex-1">{exchange.input_name || exchange.name}</p>
        {exchange.uncertainty_type > 0 && (
          <span className={`text-xs ${colors.badge} text-white px-2 py-0.5 rounded ml-2`}>
            Uncertain
          </span>
        )}
      </div>

      {/* Amount - editable when pinned */}
      <div className="mt-2 flex items-center gap-2">
        <span className="text-xs text-gray-600">Amount:</span>
        {isPinned && onAmountChange ? (
          <input
            type="number"
            defaultValue={exchange.amount}
            step="0.0001"
            className={`flex-1 px-2 py-1 text-xs border ${colors.input} rounded focus:outline-none focus:ring-2 font-mono`}
            title="Edit amount and unpin to save"
            onChange={(e) => {
              const newAmount = parseFloat(e.target.value)
              if (!isNaN(newAmount)) {
                onAmountChange(newAmount)
              }
            }}
          />
        ) : (
          <span className="font-mono text-xs">{exchange.amount}</span>
        )}
        <span className="text-xs text-gray-600">{exchange.unit}</span>
      </div>

      {/* Additional info */}
      <div className="mt-2 space-y-1">
        {exchange.input_database && (
          <p className="text-xs text-gray-500">
            <span className="font-medium">Database:</span> {exchange.input_database}
          </p>
        )}
        {exchange.input_location && (
          <p className="text-xs text-gray-500">
            📍 {exchange.input_location}
          </p>
        )}
        {exchange.categories && exchange.categories.length > 0 && (
          <p className="text-xs text-gray-500">
            🏷️ {exchange.categories.join(' → ')}
          </p>
        )}
        {exchange.formula && (
          <p className="text-xs text-gray-500">
            <span className="font-medium">Formula:</span>{' '}
            <span className="font-mono">{exchange.formula}</span>
          </p>
        )}
      </div>
    </div>
  )
}
