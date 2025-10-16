/**
 * Navigation Configuration
 *
 * Defines the sidebar navigation structure for the Activity Browser.
 * Similar to eaternity-dashboard pattern, this allows multiple parallel
 * implementations to coexist for hackathon/experimental designs.
 */

import type { LucideIcon } from 'lucide-react'
import { Database, Beaker, Layers, FileText, Network } from 'lucide-react'

export interface NavItem {
  title: string
  url: string
  icon: string
  isActive?: boolean
  items?: NavSubItem[]
  badge?: {
    text: string
    variant?: 'default' | 'success' | 'beta'
    className?: string
  }
}

export interface NavSubItem {
  title: string
  url: string
  icon: string
  isActive?: boolean
  badge?: {
    text: string
    variant?: 'default' | 'success' | 'beta'
    className?: string
  }
}

export const navItems: NavItem[] = [
  {
    title: 'Activity Browser',
    url: '#',
    icon: 'database',
    isActive: false,
    items: [
      {
        title: 'Browser v1',
        url: '/browser/v1',
        icon: 'layoutGrid',
        badge: {
          text: 'Current',
          variant: 'default',
          className: 'bg-blue-500 text-white hover:bg-blue-600'
        }
      },
      {
        title: 'Browser v2',
        url: '/browser/v2',
        icon: 'layoutGrid',
        badge: {
          text: 'New',
          variant: 'success',
          className: 'bg-green-500 text-white hover:bg-green-600'
        }
      },
      {
        title: 'Browser v3',
        url: '/browser/v3',
        icon: 'layoutGrid',
        badge: {
          text: 'Beta',
          variant: 'beta',
          className: 'bg-purple-500 text-white hover:bg-purple-600'
        }
      },
      {
        title: 'Browser v4: Designer',
        url: '/browser/v4',
        icon: 'network',
        badge: {
          text: 'New',
          variant: 'success',
          className: 'bg-gradient-to-r from-blue-500 to-purple-500 text-white hover:from-blue-600 hover:to-purple-600'
        }
      }
    ]
  },
  {
    title: 'LCA Calculator',
    url: '#',
    icon: 'calculator',
    isActive: false,
    items: [
      {
        title: 'Simple Calculator',
        url: '/calculator/simple',
        icon: 'calculator'
      },
      {
        title: 'Batch Calculator',
        url: '/calculator/batch',
        icon: 'layers'
      }
    ]
  },
  {
    title: 'Documentation',
    url: '/docs',
    icon: 'fileText',
    isActive: false,
    items: []
  }
]

// Icon mapping for string-based icon names
export const iconMap: Record<string, LucideIcon> = {
  database: Database,
  calculator: Beaker,
  layers: Layers,
  fileText: FileText,
  layoutGrid: Layers,
  network: Network,
}
