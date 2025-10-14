/**
 * API client for backend communication
 */
import axios, { AxiosError } from 'axios'
import { invoke } from '@tauri-apps/api/core'
import type {
  Project,
  Database,
  ActivityList,
  ActivityDetail,
  ProjectSwitchResponse,
  Method,
  LCARequest,
  LCAResponse,
  ExchangeCreate,
  ExchangeUpdate,
  ExchangeDeleteResponse,
  Activity,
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
      return import.meta.env.VITE_API_URL || 'http://localhost:8000'
    }
  }
  // In browser (dev mode with Vite), use proxy or env variable
  return import.meta.env.VITE_API_URL || 'http://localhost:8000'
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

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: '/api/v1', // Will be set dynamically by interceptor
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds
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

export const api = {
  /**
   * Projects API
   */
  async getProjects(): Promise<Project[]> {
    const response = await apiClient.get<Project[]>('/projects/')
    return response.data
  },

  async switchProject(projectName: string): Promise<ProjectSwitchResponse> {
    const response = await apiClient.post<ProjectSwitchResponse>(
      `/projects/${projectName}/switch`
    )
    return response.data
  },

  /**
   * Databases API
   */
  async getDatabases(projectName: string): Promise<Database[]> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    const response = await apiClient.get<Database[]>(`/databases/?${params}`)
    return response.data
  },

  async createDatabase(projectName: string, name: string): Promise<{ success: boolean; database: string; message: string }> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    const response = await apiClient.post(`/databases/?${params}`, { name })
    return response.data
  },

  async copyActivity(
    projectName: string,
    sourceDatabase: string,
    sourceCode: string,
    targetDatabase: string,
    newCode?: string,
    newName?: string
  ): Promise<{ success: boolean; message: string }> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    const response = await apiClient.post(`/databases/copy-activity?${params}`, {
      source_database: sourceDatabase,
      source_code: sourceCode,
      target_database: targetDatabase,
      new_code: newCode,
      new_name: newName,
    })
    return response.data
  },

  /**
   * Activities API
   */
  async getActivities(
    projectName: string,
    databaseName: string,
    offset: number = 0,
    limit: number = 100,
    search?: string
  ): Promise<ActivityList> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    params.append('offset', offset.toString())
    params.append('limit', limit.toString())
    if (search) params.append('search', search)

    const response = await apiClient.get<ActivityList>(
      `/activities/database/${databaseName}?${params}`
    )
    return response.data
  },

  async getActivity(projectName: string, database: string, code: string): Promise<ActivityDetail> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    const response = await apiClient.get<ActivityDetail>(
      `/activities/${database}/${code}?${params}`
    )
    return response.data
  },

  async createActivity(
    projectName: string,
    database: string,
    code: string,
    name: string,
    unit: string = 'kilogram',
    location: string = 'GLO',
    comment: string = ''
  ): Promise<{ success: boolean; database: string; code: string; message: string }> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    const response = await apiClient.post(`/activities/?${params}`, {
      database,
      code,
      name,
      unit,
      location,
      comment,
    })
    return response.data
  },

  /**
   * LCA Calculations API
   */
  async getMethods(projectName: string): Promise<Method[]> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    const response = await apiClient.get<Method[]>(`/calculations/methods?${params}`)
    return response.data
  },

  async calculateLCA(projectName: string, request: LCARequest): Promise<LCAResponse> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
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
    projectName: string,
    database: string,
    code: string,
    exchange: ExchangeCreate
  ): Promise<{ success: boolean; message: string; activity: ActivityDetail }> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    const response = await apiClient.post(
      `/activities/add-exchange?${params}`,
      {
        target_database: database,
        target_code: code,
        input_database: exchange.input_database,
        input_code: exchange.input_code,
        amount: exchange.amount,
        exchange_type: exchange.type || 'technosphere',
      }
    )
    return response.data
  },

  async deleteExchange(
    projectName: string,
    database: string,
    code: string,
    inputDatabase: string,
    inputCode: string
  ): Promise<ExchangeDeleteResponse> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    const response = await apiClient.delete<ExchangeDeleteResponse>(
      `/activities/${database}/${code}/exchanges/${inputDatabase}/${inputCode}?${params}`
    )
    return response.data
  },

  async updateExchange(
    projectName: string,
    database: string,
    code: string,
    inputDatabase: string,
    inputCode: string,
    exchange: ExchangeUpdate
  ): Promise<{ success: boolean; message: string; activity: ActivityDetail }> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    const response = await apiClient.put(
      `/activities/update-exchange?${params}`,
      {
        target_database: database,
        target_code: code,
        input_database: inputDatabase,
        input_code: inputCode,
        amount: exchange.amount,
      }
    )
    return response.data
  },

  async searchActivities(projectName: string, searchTerm: string, limit: number = 50): Promise<Activity[]> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    params.append('q', searchTerm)
    params.append('limit', limit.toString())

    const response = await apiClient.get<Activity[]>(
      `/activities/search?${params}`
    )
    return response.data
  },

  async getConsumers(projectName: string, database: string, code: string, limit: number = 50): Promise<Activity[]> {
    const params = new URLSearchParams()
    params.append('project_name', projectName)
    params.append('limit', limit.toString())

    const response = await apiClient.get<Activity[]>(
      `/activities/${database}/${code}/consumers?${params}`
    )
    return response.data
  },
}

// Export for testing/mocking
export { apiClient }
