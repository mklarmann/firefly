import React from 'react'

export type TabType = 'projects' | 'databases' | 'lca-setup' | 'parameters'

interface Tab {
  id: TabType
  label: string
  icon: string
}

interface TabNavigationProps {
  activeTab: TabType
  onTabChange: (tab: TabType) => void
}

const tabs: Tab[] = [
  { id: 'projects', label: 'Projects', icon: '📁' },
  { id: 'databases', label: 'Databases', icon: '🗄️' },
  { id: 'lca-setup', label: 'LCA Setup', icon: '⚙️' },
  { id: 'parameters', label: 'Parameters', icon: '🔢' },
]

export const TabNavigation: React.FC<TabNavigationProps> = ({ activeTab, onTabChange }) => {
  return (
    <div className="border-b bg-gray-50">
      <nav className="flex flex-col">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`px-4 py-3 text-left text-sm font-medium border-b transition ${
              activeTab === tab.id
                ? 'bg-white text-blue-600 border-l-4 border-l-blue-600'
                : 'text-gray-700 hover:bg-gray-100 border-l-4 border-l-transparent'
            }`}
          >
            <span className="mr-2">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
