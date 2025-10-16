/**
 * Global application state using Zustand
 */
import { create } from 'zustand'
import { api } from '@/services/api'
import type { Project, Database } from '@/types/api'

interface AppState {
  // State
  projects: Project[]
  currentProject: Project | null
  databases: Database[]
  isLoading: boolean
  error: string | null

  // Actions
  fetchProjects: () => Promise<void>
  createProject: (name: string) => Promise<void>
  switchProject: (projectName: string) => Promise<void>
  fetchDatabases: () => Promise<void>
  clearError: () => void
}

export const useAppStore = create<AppState>((set, get) => ({
  // Initial state
  projects: [],
  currentProject: null,
  databases: [],
  isLoading: false,
  error: null,

  // Actions
  fetchProjects: async () => {
    set({ isLoading: true, error: null })
    try {
      const projects = await api.getProjects()
      const current = projects.find((p) => p.current) || null
      set({ projects, currentProject: current, isLoading: false })

      // Auto-fetch databases for current project
      if (current) {
        get().fetchDatabases()
      }
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch projects',
        isLoading: false,
      })
    }
  },
  
  createProject: async (name: string) => {
    set({ isLoading: true, error: null })
    try {
      await api.createProject({ name })
      // Refetch projects to include new one
      await get().fetchProjects()
      // Switch to the newly created project
      await get().switchProject(name)
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to create project',
        isLoading: false,
      })
      throw error; // Re-throw to handle in UI component
    }
  },

  switchProject: async (projectName: string) => {
    set({ isLoading: true, error: null })
    try {
      await api.switchProject(projectName)
      // Refetch projects to update current
      await get().fetchProjects()
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to switch project',
        isLoading: false,
      })
    }
  },

  fetchDatabases: async () => {
    const { currentProject } = get()
    if (!currentProject) {
      set({ error: 'No project selected', isLoading: false })
      return
    }

    set({ isLoading: true, error: null })
    try {
      const databases = await api.getDatabases()
      set({ databases, isLoading: false })
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to fetch databases',
        isLoading: false,
      })
    }
  },

  clearError: () => set({ error: null }),
}))
