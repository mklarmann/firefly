/**
 * React Router Configuration
 *
 * Defines all routes for the application with MainLayout
 */

import { createBrowserRouter, Navigate } from 'react-router-dom'
import { MainLayout } from '@/components/MainLayout'
import { BrowserV1 } from '@/routes/browser/v1/BrowserV1'
import { BrowserV2 } from '@/routes/browser/v2/BrowserV2'
import { BrowserV3 } from '@/routes/browser/v3/BrowserV3'
import { BrowserV4 } from '@/routes/browser/v4/BrowserV4'
import { BrowserFWeSimple } from '@/routes/browser/fwe-simple/BrowserFWeSimple'
import { ActivityGraph } from '@/routes/graph/ActivityGraph'
import { ProjectPermissions } from '@/routes/permissions/ProjectPermissions'
import { Documentation } from '@/routes/docs/Documentation'

// Placeholder for unimplemented routes
function ComingSoon({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-center p-12">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-muted-foreground mb-2">{title}</h2>
        <p className="text-muted-foreground">Coming soon!</p>
      </div>
    </div>
  )
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/browser/v1" replace />,
      },
      {
        path: 'browser/v1',
        element: <BrowserV1 />,
      },
      {
        path: 'browser/v2',
        element: <BrowserV2 />,
      },
      {
        path: 'browser/v3',
        element: <BrowserV3 />,
      },
      {
        path: 'browser/v4',
        element: <BrowserV4 />,
      },
      {
        path: 'browser/fwe-simple',
        element: <BrowserFWeSimple />,
      },
      {
        path: 'graph',
        element: <ActivityGraph />,
      },
      {
        path: 'calculator/simple',
        element: <ComingSoon title="Simple Calculator" />,
      },
      {
        path: 'calculator/batch',
        element: <ComingSoon title="Batch Calculator" />,
      },
      {
        path: 'docs',
        element: <Documentation />,
      },
      {
        path: 'permissions/:projectName?',
        element: <ProjectPermissions />,
      },
    ],
  },
])
