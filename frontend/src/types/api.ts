/**
 * TypeScript types matching backend Pydantic models
 */

export interface AppConfig {
  version: string
  project_name: string
  multi_user_mode: boolean
}

export interface LoginRequest {
  username: string
  password: string
}

export interface RegisterRequest {
  username: string
  email: string
  password: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  user_id: number
  username: string
}

export interface Project {
  name: string
  current: boolean
  num_databases: number
  databases: string[]
  permission?: 'read' | 'write' | 'owner'
}

export interface Database {
  name: string
  num_activities: number
  depends: string[]
  backend: string
}

export interface Activity {
  key: [string, string]  // [database, code]
  name: string
  code: string
  unit: string
  location: string
  database: string
  categories?: string[]  // For biosphere flows
}

export interface PaginationMeta {
  offset: number
  limit: number
  total: number
  has_more: boolean
}

export interface ActivityList {
  activities: Activity[]
  pagination: PaginationMeta
}

export interface Exchange {
  amount: number
  unit: string
  input_key: [string, string] | null
  input_name: string
  name: string  // Alias for input_name (used in display)
  input_database: string
  input_location: string
  location: string  // Alias for input_location (used in display)
  formula: string
  uncertainty_type: number
  categories?: string[]  // For biosphere exchanges
}

export interface ExchangesByType {
  production: Exchange[]
  technosphere: Exchange[]
  biosphere: Exchange[]
}

export interface ActivityDetail {
  key: [string, string]
  name: string
  code: string
  unit: string
  location: string
  comment: string
  database: string
  exchanges: ExchangesByType
  metadata: Record<string, string>
}

export interface ApiError {
  detail: string
}

export interface ProjectSwitchResponse {
  success: boolean
  project: string
  num_databases: number
}

// LCA Calculation Types

export interface Method {
  name: string[]  // Method tuple as array
  display_name: string
  unit: string
  description: string
  abbreviation: string
}

export interface LCARequest {
  activity_database: string
  activity_code: string
  amount: number
  method: string[]  // Method tuple as array
  top_contributions?: number
}

export interface FunctionalUnit {
  activity: string[]  // [database, code]
  activity_name: string
  amount: number
  unit: string
}

export interface MethodInfo {
  name: string[]
  display_name: string
  unit: string
  description: string
}

export interface LCAResults {
  total_score: number
  unit: string
}

export interface Contribution {
  activity_key: string[]  // [database, code]
  activity_name: string
  database: string
  location: string
  contribution: number
  contribution_percent: number
}

export interface LCAResponse {
  functional_unit: FunctionalUnit
  method: MethodInfo
  results: LCAResults
  contributions: Contribution[]
}

// Exchange Management Types

export interface ExchangeCreate {
  input_database: string
  input_code: string
  amount: number
  type: 'technosphere' | 'biosphere' | 'production'
  unit?: string
  formula?: string
  uncertainty_type?: number
}

export interface ExchangeUpdate {
  amount?: number
  formula?: string
  uncertainty_type?: number
}

export interface ExchangeDeleteResponse {
  success: boolean
  message: string
  exchanges_remaining: number
}

// Permission Management Types

export interface UserPermissionInfo {
  id: number
  username: string
  email: string
  permission: 'read' | 'write' | 'owner'
  granted_at: string
}

export interface ProjectPermissionsResponse {
  project_name: string
  users: UserPermissionInfo[]
}

export interface PermissionGrantRequest {
  user_id?: number
  username?: string
  permission: 'read' | 'write' | 'owner'
}

export interface PermissionResponse {
  success: boolean
  message: string
}

export interface UserSearchResult {
  id: number
  username: string
}

export interface UserSearchResponse {
  users: UserSearchResult[]
}

// Project Creation Types

export interface RemoteProject {
  name: string
}

export interface ProjectCreateRequest {
  name: string
  remote_seed?: string
}

export interface ProjectCreateResponse {
  success: boolean
  project: string
  num_databases: number
  databases: string[]
  message: string
}

export interface ProjectBackupResponse {
  success: boolean
  project: string
  backup_path: string
  message: string
}

export interface ProjectRestoreRequest {
  file: File
  project_name?: string
  overwrite?: boolean
}

// Force reload timestamp: 2025-10-14
