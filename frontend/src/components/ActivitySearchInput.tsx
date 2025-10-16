/**
 * Reusable Activity Search Input Component
 * Provides a search input with result count display
 * Uses Fuse.js for fuzzy searching
 */

import { Input } from '@/components/ui/input'

interface ActivitySearchInputProps {
  /** Current search query */
  value: string
  /** Callback when search query changes */
  onChange: (query: string) => void
  /** Number of filtered results */
  filteredCount: number
  /** Total number of activities */
  totalCount: number
  /** Whether search is active */
  isSearching: boolean
  /** Placeholder text for input */
  placeholder?: string
  /** Test ID for the input */
  testId?: string
  /** Additional CSS classes */
  className?: string
}

/**
 * Search input component for activities with result count display
 *
 * @example
 * const { searchQuery, setSearchQuery, filteredActivities, totalActivities, isSearching } =
 *   useActivitySearch({ activities: allActivities })
 *
 * <ActivitySearchInput
 *   value={searchQuery}
 *   onChange={setSearchQuery}
 *   filteredCount={filteredActivities.length}
 *   totalCount={totalActivities}
 *   isSearching={isSearching}
 * />
 */
export function ActivitySearchInput({
  value,
  onChange,
  filteredCount,
  totalCount,
  isSearching,
  placeholder = 'Search activities...',
  testId = 'activities-search-input',
  className = '',
}: ActivitySearchInputProps) {
  return (
    <div className={className}>
      <Input
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={testId}
        className="w-full"
      />
      <div className="text-xs text-muted-foreground mt-2">
        {isSearching ? (
          <>
            Found {filteredCount} of {totalCount} activities
          </>
        ) : (
          <>{totalCount} activities total</>
        )}
      </div>
    </div>
  )
}
