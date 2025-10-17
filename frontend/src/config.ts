/**
 * Application configuration.
 * Configuration is fetched from the backend on startup.
 */

import type { AppConfig } from '@/types/api'

// Runtime config fetched from backend
let runtimeConfig: AppConfig | null = null

export const config = {
  /**
   * API base URL
   * If not set, uses relative URLs (same domain as frontend).
   * This allows the frontend to work behind the same nginx proxy as the backend.
   */
  apiUrl: import.meta.env.VITE_API_URL || '',

  /**
   * Multi-user mode flag.
   * Fetched from backend at runtime.
   */
  get multiUserMode(): boolean {
    return runtimeConfig?.multi_user_mode ?? false
  },

  /**
   * Is running in bundled/Tauri mode
   */
  isBundled: '__TAURI__' in window,

  /**
   * Backend version
   */
  get version(): string {
    return runtimeConfig?.version ?? 'unknown'
  },

  /**
   * Project name
   */
  get projectName(): string {
    return runtimeConfig?.project_name ?? 'Brightway Firefly'
  },
}

/**
 * Set the runtime configuration fetched from backend
 */
export function setRuntimeConfig(cfg: AppConfig): void {
  runtimeConfig = cfg
  console.log('[Config] Runtime config loaded:', cfg)
}

/**
 * Get the current runtime configuration
 */
export function getRuntimeConfig(): AppConfig | null {
  return runtimeConfig
}

/**
 * Check if authentication is required based on environment.
 */
export function isAuthRequired(): boolean {
  // In bundled mode, never require auth
  if (config.isBundled) {
    return false
  }

  // Otherwise, check multi-user flag from backend
  return config.multiUserMode
}
