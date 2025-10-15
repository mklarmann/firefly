import React from 'react'
import type { Project } from '../../types/api'

interface ProjectsTabProps {
  projects: Project[]
  onProjectSwitch: (projectName: string) => void
}

export const ProjectsTab: React.FC<ProjectsTabProps> = ({ projects, onProjectSwitch }) => {
  return (
    <div className="p-4">
      <h2 className="text-sm font-semibold mb-3 text-gray-700 uppercase tracking-wide">
        All Projects ({projects.length})
      </h2>
      <div className="space-y-2">
        {projects.map((project) => (
          <button
            key={project.name}
            onClick={() => onProjectSwitch(project.name)}
            className={`w-full border rounded-lg p-3 text-left transition ${
              project.current
                ? 'border-blue-500 bg-blue-50 ring-2 ring-blue-200'
                : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50 cursor-pointer'
            }`}
            data-testid="project-item"
            disabled={project.current}
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-medium text-sm" data-testid="project-name">
                {project.name}
              </h3>
              {project.current && (
                <span className="text-xs bg-blue-500 text-white px-2 py-0.5 rounded">
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-gray-600">
              {project.num_databases} database{project.num_databases !== 1 ? 's' : ''}
            </p>
          </button>
        ))}
      </div>
    </div>
  )
}
