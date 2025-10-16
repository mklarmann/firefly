/**
 * Graph Display Settings Component
 *
 * Reusable component for graph visualization settings (depth, layout)
 */
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface GraphDisplaySettingsProps {
  inputDepth: number
  onInputDepthChange: (depth: number) => void
  activeLayout: string
  onLayoutChange: (layout: string) => void
  showLayoutSelector?: boolean
  showLabels?: boolean
}

export function GraphDisplaySettings({
  inputDepth,
  onInputDepthChange,
  activeLayout,
  onLayoutChange,
  showLayoutSelector = true,
  showLabels = true,
}: GraphDisplaySettingsProps) {
  return (
    <div className="space-y-3">
      {/* Depth Selector */}
      <div className="flex items-center gap-3">
        {showLabels && (
          <Label htmlFor="input-depth" className="text-sm w-24 shrink-0">
            Graph Depth:
          </Label>
        )}
        <Select
          value={inputDepth.toString()}
          onValueChange={(val) => onInputDepthChange(parseInt(val))}
        >
          <SelectTrigger
            id="input-depth"
            data-testid="input-depth-select"
            className="flex-1"
          >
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

      {/* Layout Selector */}
      {showLayoutSelector && (
        <div className="flex items-center gap-3">
          {showLabels && (
            <Label htmlFor="layout-select" className="text-sm w-24 shrink-0">
              Graph Layout:
            </Label>
          )}
          <Select value={activeLayout} onValueChange={onLayoutChange}>
            <SelectTrigger
              id="layout-select"
              data-testid="layout-select"
              className="flex-1"
            >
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
  )
}
