/**
 * API client for backend communication
 */
import axios, { AxiosError } from 'axios'
import type {
  Project,
  Database,
  ActivityList,
  ActivityDetail,
  ProjectSwitchResponse,
  Method,
  LCARequest,
  LCAResponse,
} from '@/types/api'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds
})

// Error handling interceptor
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    console.error('API Error:', error.response?.data || error.message)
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
  async getDatabases(): Promise<Database[]> {
    const response = await apiClient.get<Database[]>('/databases/')
    return response.data
  },

  /**
   * Activities API
   */
  async getActivities(
    databaseName: string,
    offset: number = 0,
    limit: number = 100,
    search?: string
  ): Promise<ActivityList> {
    const params = new URLSearchParams()
    params.append('offset', offset.toString())
    params.append('limit', limit.toString())
    if (search) params.append('search', search)

    const response = await apiClient.get<ActivityList>(
      `/activities/database/${databaseName}?${params}`
    )
    return response.data
  },

  async getActivity(database: string, code: string): Promise<ActivityDetail> {
    const response = await apiClient.get<ActivityDetail>(
      `/activities/${database}/${code}`
    )
    return response.data
  },

  /**
   * LCA Calculations API
   */
  async getMethods(): Promise<Method[]> {
    const response = await apiClient.get<Method[]>('/calculations/methods')
    return response.data
  },

  async calculateLCA(request: LCARequest): Promise<LCAResponse> {
    const response = await apiClient.post<LCAResponse>(
      '/calculations/lca',
      request,
      {
        timeout: 60000, // LCA calculations can take longer - 60 seconds
      }
    )
    return response.data
  },
}

// Export for testing/mocking
export { apiClient }
