import React from 'react'
import { ExchangeSection } from './ExchangeSection'
import type { ActivityDetail } from '../../types/api'

interface ActivityDetailPanelProps {
  activity: ActivityDetail
  isPinned: boolean
  onPin: () => void
  onCopy: () => void
  onCalculateLCA: () => void
  onAmountChange: (inputKey: [string, string], newAmount: number) => void
}

export const ActivityDetailPanel: React.FC<ActivityDetailPanelProps> = ({
  activity,
  isPinned,
  onPin,
  onCopy,
  onCalculateLCA,
  onAmountChange,
}) => {
  return (
    <div className="bg-white m-4 rounded-lg shadow">
      {/* Header */}
      <div className={`border-b px-6 py-4 ${isPinned ? 'bg-gradient-to-r from-purple-50 to-white' : 'bg-gradient-to-r from-blue-50 to-white'}`}>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-gray-900">{activity.name}</h2>
              {isPinned && (
                <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs font-semibold rounded flex items-center gap-1">
                  📌 PINNED
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
              <span>📍 {activity.location}</span>
              <span>📦 {activity.unit}</span>
              <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                {activity.database}
              </span>
            </div>
            {isPinned && (
              <div className="mt-2 text-xs text-purple-600 bg-purple-50 px-3 py-1 rounded inline-block">
                💡 Browse other databases and drag flows here to add them
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={onCalculateLCA}
              className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white text-sm rounded-lg transition flex items-center gap-2"
              title="Calculate environmental impact (LCA)"
              data-testid="calculate-lca-button"
            >
              <span>⚡</span>
              Calculate LCA
            </button>
            <button
              onClick={onPin}
              className={`px-4 py-2 text-white text-sm rounded-lg transition flex items-center gap-2 ${
                isPinned
                  ? 'bg-purple-500 hover:bg-purple-600'
                  : 'bg-gray-500 hover:bg-gray-600'
              }`}
              title={isPinned ? "Unpin this activity (will save any modified amounts)" : "Pin this activity to add flows from other databases"}
            >
              <span>{isPinned ? '📍' : '📌'}</span>
              {isPinned ? 'Unpin' : 'Pin'}
            </button>
            <button
              onClick={onCopy}
              className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white text-sm rounded-lg transition flex items-center gap-2"
              title="Copy this activity to another database"
            >
              <span>📋</span>
              Copy
            </button>
          </div>
        </div>
      </div>

      {/* Basic Info */}
      <div className="px-6 py-4 border-b bg-white">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-gray-500 uppercase">Code</p>
            <p className="font-mono text-sm">{activity.code}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500 uppercase">Database</p>
            <p className="font-medium text-sm">{activity.database}</p>
          </div>
        </div>
      </div>

      {/* Exchanges Summary */}
      <div className="px-6 py-4 border-b bg-gray-50">
        <h3 className="text-sm font-semibold mb-3 text-gray-700">Exchanges Summary</h3>
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-green-50 border border-green-200 rounded p-3">
            <div className="text-green-700 font-semibold text-lg">
              {activity.exchanges.production.length}
            </div>
            <div className="text-xs text-green-600">Production</div>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded p-3">
            <div className="text-blue-700 font-semibold text-lg">
              {activity.exchanges.technosphere.length}
            </div>
            <div className="text-xs text-blue-600">Technosphere</div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded p-3">
            <div className="text-amber-700 font-semibold text-lg">
              {activity.exchanges.biosphere.length}
            </div>
            <div className="text-xs text-amber-600">Biosphere</div>
          </div>
        </div>
      </div>

      {/* Exchanges Detail */}
      <div className="px-6 py-4 space-y-6">
        <ExchangeSection
          title="Production Exchanges"
          icon="🟢"
          exchanges={activity.exchanges.production}
          type="production"
          color="text-green-700"
          isPinned={isPinned}
          onAmountChange={onAmountChange}
        />
        <ExchangeSection
          title="Technosphere Exchanges"
          icon="🔵"
          exchanges={activity.exchanges.technosphere}
          type="technosphere"
          color="text-blue-700"
          isPinned={isPinned}
          onAmountChange={onAmountChange}
        />
        <ExchangeSection
          title="Biosphere Exchanges"
          icon="🟡"
          exchanges={activity.exchanges.biosphere}
          type="biosphere"
          color="text-amber-700"
          isPinned={isPinned}
          onAmountChange={onAmountChange}
        />
      </div>
    </div>
  )
}
