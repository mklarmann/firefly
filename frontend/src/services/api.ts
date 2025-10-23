/**
 * API client for backend communication
 */
import axios, { AxiosError } from 'axios'
import type { InternalAxiosRequestConfig, AxiosResponse } from 'axios'
import { invoke } from '@tauri-apps/api/core'
import { fetch as tauriFetch } from '@tauri-apps/plugin-http'
import { useAppStore } from '@/stores/appStore'
import type {
  AppConfig,
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  Project,
  Database,
  ActivityList,
  ActivityDetail,
  ProjectSwitchResponse,
  Method,
  LCARequest,
  LCAResponse,
  ExchangeDeleteResponse,
  Activity,
  ProjectPermissionsResponse,
  PermissionGrantRequest,
  PermissionResponse,
  UserSearchResponse,
  RemoteProject,
  ProjectCreateRequest,
  ProjectCreateResponse,
  ProjectBackupResponse,
} from '@/types/api'

// Check if running in Tauri
const isTauri = '__TAURI_INTERNALS__' in window

// Backend configuration from Tauri
interface BackendConfig {
  mode: 'bundled' | 'localhost' | 'remote'
  remote_url: string
  local_port: number
}

// Get backend URL - either from Tauri config or environment variable
async function getBackendUrl(): Promise<string> {
  if (isTauri) {
    try {
      const config = await invoke<BackendConfig>('get_backend_config')
      const url = await invoke<string>('get_backend_url', { config })
      console.log('[API] Using Tauri backend URL:', url)
      return url
    } catch (error) {
      console.error('[API] Failed to get Tauri backend config, using default:', error)
      return import.meta.env.VITE_API_URL || window.location.origin
    }
  }
  // In browser (dev mode with Vite), use proxy or env variable
  // If VITE_API_URL is not set, use the same origin as the frontend
  return import.meta.env.VITE_API_URL || window.location.origin
}

// Initialize backend URL once at app startup
let backendUrlPromise: Promise<string> | null = null

function initializeBackendUrl(): Promise<string> {
  if (!backendUrlPromise) {
    backendUrlPromise = getBackendUrl()
    backendUrlPromise.then(url => {
      console.log('[API] Backend URL initialized:', url)
    })
  }
  return backendUrlPromise
}

// Create Tauri HTTP adapter for axios
async function tauriHttpAdapter(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  const url = config.url?.startsWith('http') ? config.url : `${config.baseURL}${config.url || ''}`

  console.log('[Tauri HTTP] Request:', {
    method: config.method?.toUpperCase(),
    url,
    headers: config.headers,
  })

  try {
    const response = await tauriFetch(url, {
      method: config.method?.toUpperCase() || 'GET',
      headers: config.headers || {},
      body: config.data ? JSON.stringify(config.data) : undefined,
    })

    const data = await response.json()

    console.log('[Tauri HTTP] Response:', {
      status: response.status,
      ok: response.ok,
    })

    // Convert Headers to plain object for axios
    const headersObject: Record<string, string> = {}
    response.headers.forEach((value: string, key: string) => {
      headersObject[key] = value
    })

    if (!response.ok) {
      const error = new Error(`HTTP Error: ${response.status}`) as Error & {
        response: {
          status: number
          statusText: string
          data: unknown
          headers: Record<string, string>
        }
        config: InternalAxiosRequestConfig
      }
      error.response = {
        status: response.status,
        statusText: response.statusText,
        data,
        headers: headersObject,
      }
      error.config = config
      throw error
    }

    return {
      data,
      status: response.status,
      statusText: response.statusText,
      headers: headersObject,
      config,
    }
  } catch (error) {
    console.error('[Tauri HTTP] Error:', error)
    throw error
  }
}

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: '/api/v1', // Will be set dynamically by interceptor
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds
  // Use Tauri HTTP adapter when running in Tauri to avoid macOS WebKit restrictions
  adapter: isTauri ? tauriHttpAdapter : undefined,
})

// Request interceptor to set the backend URL dynamically and add JWT token
apiClient.interceptors.request.use(
  async (config) => {
    // Set backend URL dynamically
    const backendUrl = await initializeBackendUrl()
    config.baseURL = `${backendUrl}/api/v1`

    // Add JWT token from localStorage (Zustand persist)
    const authStorage = localStorage.getItem('auth-storage')
    if (authStorage) {
      try {
        const { state } = JSON.parse(authStorage)
        if (state?.token) {
          config.headers.Authorization = `Bearer ${state.token}`
        }
      } catch (error) {
        console.error('Failed to parse auth storage:', error)
      }
    }

    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Error handling interceptor
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    console.error('API Error:', error.response?.data || error.message)

    // Handle 401 Unauthorized - token expired or invalid
    if (error.response?.status === 401) {
      // Clear auth state
      localStorage.removeItem('auth-storage')
      // Optionally redirect to login (will be handled by App.tsx)
      window.location.reload()
    }

    return Promise.reject(error)
  }
)

/**
 * Helper function to automatically inject project_name from the store
 * This eliminates the need to pass projectName to every API method
 */
function addProjectParam(params: URLSearchParams = new URLSearchParams()): URLSearchParams {
  const currentProject = useAppStore.getState().currentProject
  if (currentProject) {
    params.append('project_name', currentProject.name)
  }
  return params
}

/**
 * Activity cache - stores full activity lists by database name
 * Cache is cleared when switching projects
 */
const activityCache = new Map<string, ActivityList>()

/**
 * Clear the activity cache (called when switching projects)
 */
export function clearActivityCache(): void {
  activityCache.clear()
  console.log('[API Cache] Activity cache cleared')
}

/**
 * Clear the activity cache for a specific database
 */
function clearDatabaseCache(databaseName: string): void {
  activityCache.delete(databaseName)
  console.log(`[API Cache] Cleared cache for database: ${databaseName}`)
}

export const api = {
  /**
   * Configuration API
   */
  async getConfig(): Promise<AppConfig> {
    const backendUrl = await initializeBackendUrl()
    const response = await apiClient.get<AppConfig>('/config', {
      baseURL: backendUrl,
    })
    return response.data
  },

  /**
   * Authentication API
   */
  async login(data: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/login', data)
    return response.data
  },

  async register(data: RegisterRequest): Promise<AuthResponse> {
    const response = await apiClient.post<AuthResponse>('/auth/register', data)
    return response.data
  },

  /**
   * Projects API
   */
  async getProjects(): Promise<Project[]> {
    const response = await apiClient.get<Project[]>('/projects/')
    return response.data
  },

  async switchProject(projectName: string): Promise<ProjectSwitchResponse> {
    // Clear activity cache when switching projects
    clearActivityCache()

    const response = await apiClient.post<ProjectSwitchResponse>(
      `/projects/${projectName}/switch`
    )
    return response.data
  },

  async getRemoteProjects(): Promise<RemoteProject[]> {
    const response = await apiClient.get<RemoteProject[]>('/projects/remote')
    return response.data
  },

  async createProject(data: ProjectCreateRequest): Promise<ProjectCreateResponse> {
    const response = await apiClient.post<ProjectCreateResponse>('/projects/', data)
    return response.data
  },

  async backupProject(projectName: string): Promise<ProjectBackupResponse> {
    const response = await apiClient.post<ProjectBackupResponse>(
      `/projects/${projectName}/backup`,
      {},
      {
        timeout: 300000, // 5 minutes for large projects
      }
    )
    return response.data
  },

  async downloadBackup(projectName: string): Promise<Blob> {
    const response = await apiClient.get(`/projects/${projectName}/backup/download`, {
      responseType: 'blob',
      timeout: 300000, // 5 minutes for downloading large backup files
    })
    return response.data
  },

  async restoreProject(
    file: File,
    projectName?: string,
    overwrite?: boolean
  ): Promise<ProjectCreateResponse> {
    const formData = new FormData()
    formData.append('file', file)
    if (projectName) {
      formData.append('project_name', projectName)
    }
    if (overwrite !== undefined) {
      formData.append('overwrite', String(overwrite))
    }

    const response = await apiClient.post<ProjectCreateResponse>('/projects/restore', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 300000, // 5 minutes for large backup files
    })
    return response.data
  },

  /**
   * Databases API
   */
  async getDatabases(): Promise<Database[]> {
    const params = addProjectParam()
    const response = await apiClient.get<Database[]>(`/databases/?${params}`)
    return response.data
  },

  async createDatabase(name: string): Promise<{ success: boolean; database: string; message: string }> {
    const params = addProjectParam()
    const response = await apiClient.post(`/databases/?${params}`, { name })
    return response.data
  },

  async copyActivity(
    sourceDatabase: string,
    sourceCode: string,
    targetDatabase: string,
    newCode?: string,
    newName?: string
  ): Promise<{ success: boolean; message: string }> {
    const params = addProjectParam()
    const response = await apiClient.post(`/databases/copy-activity?${params}`, {
      source_database: sourceDatabase,
      source_code: sourceCode,
      target_database: targetDatabase,
      new_code: newCode,
      new_name: newName,
    })

    // Clear cache for target database so next fetch gets fresh data
    if (response.data.success) {
      clearDatabaseCache(targetDatabase)
    }

    return response.data
  },

  /**
   * Activities API
   */
  async getActivities(
    databaseName: string,
    offset?: number,
    limit?: number,
    search?: string
  ): Promise<ActivityList> {
    // Use cache only if no search and no limit/offset specified
    const shouldUseCache = !search && offset === undefined && limit === undefined

    if (shouldUseCache) {
      const cached = activityCache.get(databaseName)
      if (cached) {
        console.log(`[API Cache] Returning cached activities for ${databaseName} (${cached.activities.length} items)`)
        return cached
      }
    }

    const params = addProjectParam()
    if (offset !== undefined) params.append('offset', offset.toString())
    if (limit !== undefined) params.append('limit', limit.toString())
    if (search) params.append('search', search)

    const response = await apiClient.get<ActivityList>(
      `/activities/database/${databaseName}?${params}`
    )

    // Store in cache if this was a full query (no search, no limit/offset)
    if (shouldUseCache) {
      activityCache.set(databaseName, response.data)
      console.log(`[API Cache] Cached activities for ${databaseName} (${response.data.activities.length} items)`)
    }

    return response.data
  },

  async getActivity(database: string, code: string): Promise<ActivityDetail> {
    const params = addProjectParam()
    const response = await apiClient.get<ActivityDetail>(
      `/activities/${database}/${code}?${params}`
    )
    return response.data
  },

  async createActivity(
    database: string,
    code: string,
    name: string,
    unit: string = 'kilogram',
    location: string = 'GLO',
    comment: string = ''
  ): Promise<{ success: boolean; database: string; code: string; message: string }> {
    const params = addProjectParam()
    const response = await apiClient.post(`/activities/?${params}`, {
      database,
      code,
      name,
      unit,
      location,
      comment,
    })

    // Clear cache for database so next fetch gets fresh data
    if (response.data.success) {
      clearDatabaseCache(database)
    }

    return response.data
  },

  async createGroupedActivity(
    database: string,
    name: string,
    location: string,
    unit: string,
    components: Array<{ database: string; code: string; name: string; amount: number }>
  ): Promise<{ success: boolean; database: string; code: string; name: string; message: string }> {
    const params = addProjectParam()
    const response = await apiClient.post(`/activities/create-grouped?${params}`, {
      database,
      name,
      location,
      unit,
      components,
    })

    // Clear cache for database so next fetch gets fresh data
    if (response.data.success) {
      clearDatabaseCache(database)
    }

    return response.data
  },

  /**
   * LCA Calculations API
   */
  async getMethods(): Promise<Method[]> {
    const params = addProjectParam()
    const response = await apiClient.get<Method[]>(`/calculations/methods?${params}`)
    return response.data
  },

  async calculateLCA(request: LCARequest): Promise<LCAResponse> {
    const params = addProjectParam()
    const response = await apiClient.post<LCAResponse>(
      `/calculations/lca?${params}`,
      request,
      {
        timeout: 60000, // LCA calculations can take longer - 60 seconds
      }
    )
    return response.data
  },

  /**
   * Exchange Management API
   */
  async addExchange(
    database: string,
    code: string,
    inputDatabase: string,
    inputCode: string,
    amount: number,
    exchangeType: 'technosphere' | 'biosphere' | 'production' = 'technosphere'
  ): Promise<{ success: boolean; message: string; activity: ActivityDetail }> {
    const params = addProjectParam()
    const response = await apiClient.post(
      `/activities/add-exchange?${params}`,
      {
        target_database: database,
        target_code: code,
        input_database: inputDatabase,
        input_code: inputCode,
        amount: amount,
        exchange_type: exchangeType,
      }
    )
    return response.data
  },

  async deleteExchange(
    database: string,
    code: string,
    inputDatabase: string,
    inputCode: string
  ): Promise<ExchangeDeleteResponse> {
    const params = addProjectParam()
    const response = await apiClient.delete<ExchangeDeleteResponse>(
      `/activities/${database}/${code}/exchanges/${inputDatabase}/${inputCode}?${params}`
    )
    return response.data
  },

  async updateExchange(
    database: string,
    code: string,
    inputDatabase: string,
    inputCode: string,
    amount: number
  ): Promise<{ success: boolean; message: string; activity: ActivityDetail }> {
    const params = addProjectParam()
    const response = await apiClient.put(
      `/activities/update-exchange?${params}`,
      {
        target_database: database,
        target_code: code,
        input_database: inputDatabase,
        input_code: inputCode,
        amount: amount,
      }
    )
    return response.data
  },

  async searchActivities(searchTerm: string, limit: number = 50): Promise<Activity[]> {
    const params = addProjectParam()
    params.append('q', searchTerm)
    params.append('limit', limit.toString())

    const response = await apiClient.get<Activity[]>(
      `/activities/search?${params}`
    )
    return response.data
  },

  async getConsumers(database: string, code: string, limit: number = 50): Promise<Activity[]> {
    const params = addProjectParam()
    params.append('limit', limit.toString())

    const response = await apiClient.get<Activity[]>(
      `/activities/${database}/${code}/consumers?${params}`
    )
    return response.data
  },

  /**
   * Permissions API
   */
  async getProjectPermissions(projectName: string): Promise<ProjectPermissionsResponse> {
    const response = await apiClient.get<ProjectPermissionsResponse>(
      `/permissions/projects/${projectName}`
    )
    return response.data
  },

  async grantPermission(
    projectName: string,
    request: PermissionGrantRequest
  ): Promise<PermissionResponse> {
    const response = await apiClient.post<PermissionResponse>(
      `/permissions/projects/${projectName}`,
      request
    )
    return response.data
  },

  async revokePermission(
    projectName: string,
    userId: number
  ): Promise<PermissionResponse> {
    const response = await apiClient.delete<PermissionResponse>(
      `/permissions/projects/${projectName}/users/${userId}`
    )
    return response.data
  },

  async searchUsers(query: string): Promise<UserSearchResponse> {
    const response = await apiClient.get<UserSearchResponse>(
      `/permissions/users/search?q=${encodeURIComponent(query)}`
    )
    return response.data
  },
}

// Export for testing/mocking
export { apiClient }
