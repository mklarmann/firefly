/**
 * ExchangesGrid Example Component
 *
 * Demonstrates usage of the ExchangesGrid component with all three exchange types
 * React 19 compatible
 */

import { useState } from 'react'
import { ExchangesGrid } from './ExchangesGrid'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { ExchangesByType } from '@/types/api'

interface ExchangesGridExampleProps {
  exchanges: ExchangesByType
  onRemoveExchange?: (type: 'production' | 'technosphere' | 'biosphere', index: number) => void
}

export function ExchangesGridExample({
  exchanges,
  onRemoveExchange,
}: ExchangesGridExampleProps) {
  const [activeTab, setActiveTab] = useState<'production' | 'technosphere' | 'biosphere'>('technosphere')

  const handleRemove = (index: number) => {
    if (onRemoveExchange) {
      onRemoveExchange(activeTab, index)
    } else {
      console.log(`Remove ${activeTab} exchange at index ${index}`)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">Exchanges</h3>
        <p className="text-sm text-muted-foreground">
          Input and output flows for this activity
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as typeof activeTab)}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="production" data-testid="tab-production">
            Production ({exchanges.production.length})
          </TabsTrigger>
          <TabsTrigger value="technosphere" data-testid="tab-technosphere">
            Technosphere ({exchanges.technosphere.length})
          </TabsTrigger>
          <TabsTrigger value="biosphere" data-testid="tab-biosphere">
            Biosphere ({exchanges.biosphere.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="production" className="mt-4">
          <ExchangesGrid
            exchanges={exchanges.production}
            type="production"
            onRemoveExchange={handleRemove}
            height={400}
          />
        </TabsContent>

        <TabsContent value="technosphere" className="mt-4">
          <ExchangesGrid
            exchanges={exchanges.technosphere}
            type="technosphere"
            onRemoveExchange={handleRemove}
            height={400}
          />
        </TabsContent>

        <TabsContent value="biosphere" className="mt-4">
          <ExchangesGrid
            exchanges={exchanges.biosphere}
            type="biosphere"
            onRemoveExchange={handleRemove}
            height={400}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
