/**
 * Application configuration from environment variables.
 */

export const config = {
  /**
   * API base URL
   */
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:8000',

  /**
   * Multi-user mode flag.
   * When true, authentication is required.
   * When false (local/bundled mode), authentication is skipped.
   */
  multiUserMode: import.meta.env.VITE_MULTI_USER === 'true',

  /**
   * Is running in bundled/Tauri mode
   */
  isBundled: '__TAURI__' in window,
}

/**
 * Check if authentication is required based on environment.
 */
export function isAuthRequired(): boolean {
  // In bundled mode, never require auth
  if (config.isBundled) {
    return false
  }

  // Otherwise, check multi-user flag
  return config.multiUserMode
}
