/**
 * Main Application Entry with React Router
 *
 * Organized similar to eaternity-dashboard:
 * - MainLayout wraps all routes with sidebar navigation
 * - Multiple parallel browser versions can coexist
 * - Easy to add new design experiments without conflicts
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { MainLayout } from '@/components/MainLayout'
import BrowserV1 from '@/routes/browser/v1/BrowserV1'
import BrowserV2 from '@/routes/browser/v2/BrowserV2'
import BrowserV3 from '@/routes/browser/v3/BrowserV3'
import ActivityGraph from '@/routes/graph/ActivityGraph'
import '@/index.css'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MainLayout />}>
          {/* Redirect root to Browser V1 */}
          <Route index element={<Navigate to="/browser/v1" replace />} />

          {/* Browser versions */}
          <Route path="browser/v1" element={<BrowserV1 />} />
          <Route path="browser/v2" element={<BrowserV2 />} />
          <Route path="browser/v3" element={<BrowserV3 />} />

          {/* Graph Visualization */}
          <Route path="graph" element={<ActivityGraph />} />

          {/* Placeholder for future routes */}
          <Route path="docs" element={<div className="p-6"><h1 className="text-2xl font-bold">Documentation</h1><p className="text-muted-foreground mt-2">Coming soon...</p></div>} />
          <Route path="calculator/simple" element={<div className="p-6"><h1 className="text-2xl font-bold">Simple Calculator</h1><p className="text-muted-foreground mt-2">Coming soon...</p></div>} />
          <Route path="calculator/batch" element={<div className="p-6"><h1 className="text-2xl font-bold">Batch Calculator</h1><p className="text-muted-foreground mt-2">Coming soon...</p></div>} />

          {/* 404 fallback */}
          <Route path="*" element={<div className="p-6"><h1 className="text-2xl font-bold">Page Not Found</h1><p className="text-muted-foreground mt-2">The page you're looking for doesn't exist.</p></div>} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
