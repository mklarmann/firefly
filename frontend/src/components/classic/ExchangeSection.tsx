import React from 'react'
import { ExchangeCard } from './ExchangeCard'
import type { Exchange } from '../../types/api'

interface ExchangeSectionProps {
  title: string
  icon: string
  exchanges: Exchange[]
  type: 'production' | 'technosphere' | 'biosphere'
  color: string
  isPinned: boolean
  onAmountChange?: (inputKey: [string, string], newAmount: number) => void
}

export const ExchangeSection: React.FC<ExchangeSectionProps> = ({
  title,
  icon,
  exchanges,
  type,
  color,
  isPinned,
  onAmountChange,
}) => {
  if (exchanges.length === 0) return null

  return (
    <div>
      <h3 className={`text-sm font-semibold mb-3 ${color} flex items-center`}>
        <span className="mr-2">{icon}</span>
        {title} ({exchanges.length})
      </h3>
      <div className="space-y-2">
        {exchanges.map((ex, idx) => (
          <ExchangeCard
            key={idx}
            exchange={ex}
            type={type}
            isPinned={isPinned}
            onAmountChange={
              ex.input_key && onAmountChange
                ? (newAmount) => onAmountChange(ex.input_key!, newAmount)
                : undefined
            }
          />
        ))}
      </div>
    </div>
  )
}
