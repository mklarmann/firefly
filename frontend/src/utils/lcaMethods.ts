/**
 * LCIA Method Utilities
 *
 * Provides helper functions for working with LCIA methods, including:
 * - Default/recommended method identification
 * - Method categorization
 * - Intelligent sorting
 */

import type { Method } from '@/types/api'

// Recommended default methods in order of preference
export const RECOMMENDED_METHODS = [
  ['IPCC 2013', 'climate change', 'GWP 100a'],
  ['IPCC 2021', 'climate change', 'GWP 100'],
  ['IPCC 2021', 'climate change', 'global warming potential (GWP100)'],
] as const

// Common method patterns for categorization
export const METHOD_CATEGORIES = {
  'climate-change': ['IPCC', 'climate change', 'GWP', 'global warming'],
  'eutrophication': ['eutrophication', 'freshwater', 'marine'],
  'acidification': ['acidification', 'terrestrial'],
  'resource-depletion': ['resource', 'depletion', 'fossil', 'mineral'],
  'toxicity': ['toxicity', 'ecotoxicity', 'human toxicity'],
  'land-use': ['land use', 'land occupation', 'transformation'],
  'water-use': ['water', 'consumption', 'depletion'],
  'ozone-depletion': ['ozone', 'depletion', 'ODP'],
  'particulate-matter': ['particulate', 'PM', 'respiratory'],
  'ionizing-radiation': ['radiation', 'ionizing'],
} as const

/**
 * Check if a method is one of the recommended defaults
 */
export function isRecommendedMethod(method: Method): boolean {
  const methodKey = JSON.stringify(method.name)
  return RECOMMENDED_METHODS.some(rec => JSON.stringify(rec) === methodKey)
}

/**
 * Find the best default method from available methods
 * Returns the first recommended method found, or null
 */
export function findDefaultMethod(methods: Method[]): Method | null {
  for (const recommended of RECOMMENDED_METHODS) {
    const found = methods.find(m =>
      JSON.stringify(m.name) === JSON.stringify(recommended)
    )
    if (found) return found
  }
  return null
}

/**
 * Categorize a method based on its name/description
 */
export function getMethodCategory(method: Method): string | null {
  const searchText = `${method.display_name} ${method.description || ''}`.toLowerCase()

  for (const [category, keywords] of Object.entries(METHOD_CATEGORIES)) {
    if (keywords.some(keyword => searchText.includes(keyword.toLowerCase()))) {
      return category
    }
  }

  return null
}

/**
 * Sort methods intelligently:
 * 1. Recommended methods first
 * 2. Then by category (climate change first)
 * 3. Then alphabetically
 */
export function sortMethods(methods: Method[]): Method[] {
  return [...methods].sort((a, b) => {
    // Recommended methods come first
    const aRecommended = isRecommendedMethod(a)
    const bRecommended = isRecommendedMethod(b)
    if (aRecommended && !bRecommended) return -1
    if (!aRecommended && bRecommended) return 1

    // If both recommended, maintain RECOMMENDED_METHODS order
    if (aRecommended && bRecommended) {
      const aIndex = RECOMMENDED_METHODS.findIndex(r => JSON.stringify(r) === JSON.stringify(a.name))
      const bIndex = RECOMMENDED_METHODS.findIndex(r => JSON.stringify(r) === JSON.stringify(b.name))
      return aIndex - bIndex
    }

    // Climate change methods come second
    const aClimate = getMethodCategory(a) === 'climate-change'
    const bClimate = getMethodCategory(b) === 'climate-change'
    if (aClimate && !bClimate) return -1
    if (!aClimate && bClimate) return 1

    // Then alphabetically
    return a.display_name.localeCompare(b.display_name)
  })
}

/**
 * Filter methods by search query and optionally by category
 */
export function filterMethods(
  methods: Method[],
  searchQuery: string,
  categoryFilter?: string | null
): Method[] {
  let filtered = methods

  // Filter by category first
  if (categoryFilter) {
    filtered = filtered.filter(m => getMethodCategory(m) === categoryFilter)
  }

  // Then filter by search query
  if (searchQuery) {
    const query = searchQuery.toLowerCase()
    filtered = filtered.filter(m =>
      m.display_name.toLowerCase().includes(query) ||
      (m.description && m.description.toLowerCase().includes(query)) ||
      (m.abbreviation && m.abbreviation.toLowerCase().includes(query))
    )
  }

  return filtered
}

/**
 * Get a human-readable category label
 */
export function getCategoryLabel(category: string): string {
  return category
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}
