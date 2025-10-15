/**
 * Number formatting utilities for LCA data
 * Avoids scientific notation (e-1, e+2) and formats numbers appropriately
 */

/**
 * Format a number for display without scientific notation
 * Aligns with eaternity-dashboard design standards
 *
 * Examples:
 * - 0.0000123 → "0.000012" (6 decimal places for very small numbers)
 * - 0.12 → "0.12"
 * - 1.5 → "1.5"
 * - 245 → "245"
 * - 2000 → "2,000" (with thousands separator)
 * - 1234567 → "1,234,567"
 */
export function formatNumber(value: number, options?: {
  maxDecimals?: number
  minDecimals?: number
  useGrouping?: boolean
}): string {
  const {
    maxDecimals = 6,
    minDecimals = 0,
    useGrouping = true
  } = options || {}

  // Handle edge cases
  if (!isFinite(value)) return String(value)
  if (value === 0) return '0'

  const absValue = Math.abs(value)

  // Determine number of decimal places based on magnitude
  let decimals: number

  if (absValue >= 1000) {
    // Large numbers: minimal decimals
    decimals = Math.min(0, maxDecimals)
  } else if (absValue >= 1) {
    // Numbers 1-999: up to 2 decimals
    decimals = Math.min(2, maxDecimals)
  } else if (absValue >= 0.01) {
    // Numbers 0.01-0.99: up to 3 decimals
    decimals = Math.min(3, maxDecimals)
  } else {
    // Very small numbers: up to 6 decimals
    decimals = Math.min(6, maxDecimals)
  }

  // Ensure minimum decimals
  decimals = Math.max(decimals, minDecimals)

  return value.toLocaleString('en-US', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: decimals,
    useGrouping
  })
}

/**
 * Format a number specifically for exchange amounts
 * Keeps more precision for small values common in LCA
 */
export function formatExchangeAmount(value: number): string {
  return formatNumber(value, {
    maxDecimals: 6,
    minDecimals: 0,
    useGrouping: true
  })
}

/**
 * Format a number for impact assessment results
 * Similar to benchmark display style
 */
export function formatImpactValue(value: number): string {
  const absValue = Math.abs(value)

  if (absValue >= 1000) {
    // Large values: no decimals with thousands separator
    return formatNumber(value, { maxDecimals: 0, useGrouping: true })
  } else if (absValue >= 1) {
    // Medium values: up to 1 decimal
    return formatNumber(value, { maxDecimals: 1, useGrouping: true })
  } else {
    // Small values: up to 3 decimals
    return formatNumber(value, { maxDecimals: 3, useGrouping: true })
  }
}
