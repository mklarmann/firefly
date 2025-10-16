/**
 * Custom hook for fuzzy searching activities using Fuse.js
 * Provides search state management and filtered results
 */

import { useState, useMemo } from 'react'
import Fuse from 'fuse.js'
import type { Activity } from '@/types/api'

interface UseActivitySearchOptions {
  /** Activities to search through */
  activities: Activity[]
  /** Fuse.js threshold for fuzzy matching (0.0 = exact, 1.0 = match anything) */
  threshold?: number
  /** Minimum character length for matching */
  minMatchCharLength?: number
  /** Distance value for matching */
  distance?: number
  /** Whether to ignore location in search */
  ignoreLocation?: boolean
}

interface UseActivitySearchResult {
  /** Current search query */
  searchQuery: string
  /** Function to update search query */
  setSearchQuery: (query: string) => void
  /** Filtered activities based on search */
  filteredActivities: Activity[]
  /** Total number of activities */
  totalActivities: number
  /** Whether search is active (query is not empty) */
  isSearching: boolean
}

/**
 * Hook for searching activities with Fuse.js fuzzy search
 *
 * @example
 * const { searchQuery, setSearchQuery, filteredActivities } = useActivitySearch({
 *   activities: allActivities,
 *   threshold: 0.4
 * })
 */
export function useActivitySearch({
  activities,
  threshold = 0.3,
  minMatchCharLength = 2,
  distance = 100,
  ignoreLocation = true,
}: UseActivitySearchOptions): UseActivitySearchResult {
  const [searchQuery, setSearchQuery] = useState('')

  // Configure Fuse.js for fuzzy search
  const fuse = useMemo(() => {
    if (activities.length === 0) return null

    return new Fuse(activities, {
      keys: ['name', 'code', 'location'],
      threshold,
      distance,
      minMatchCharLength,
      includeScore: true,
      ignoreLocation,
    })
  }, [activities, threshold, distance, minMatchCharLength, ignoreLocation])

  // Apply fuzzy search
  const filteredActivities = useMemo(() => {
    if (!searchQuery.trim()) {
      return activities
    }

    if (!fuse) return []

    const results = fuse.search(searchQuery)
    return results.map((result) => result.item)
  }, [activities, searchQuery, fuse])

  return {
    searchQuery,
    setSearchQuery,
    filteredActivities,
    totalActivities: activities.length,
    isSearching: searchQuery.trim().length > 0,
  }
}
