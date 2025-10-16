# Brightway Firefly - Comprehensive Architecture & Core Building Blocks

**Last Updated**: October 2025
**Based on**: Desktop Activity Browser analysis + Modern web technologies

## Executive Summary

This document defines the **ideal architecture** for the Brightway Firefly, designed as a comprehensive LCA (Life Cycle Assessment) application built from **reusable, composable building blocks**. The architecture emphasizes **modularity, performance, and professional UX** comparable to tools like VS Code, Jupyter Lab, and desktop IDE applications.

---

## Table of Contents

1. [Core Building Blocks](#core-building-blocks)
2. [Missing Features from Desktop AB](#missing-features-from-desktop-ab)
3. [Modern Library Recommendations](#modern-library-recommendations)
4. [Complete Application Architecture](#complete-application-architecture)
5. [Implementation Roadmap](#implementation-roadmap)

---

## Core Building Blocks

### 1. ✅ Editable Data Grid System (IMPLEMENTED)
**Library**: `@rowsncolumns/grid` + `react-konva`

**Features**:
- Canvas-based high-performance rendering (handles 10,000+ rows)
- Single-click inline editing (Amount, Unit, Formula, etc.)
- Resizable columns with drag handles
- Full keyboard navigation (Arrow keys, Tab, Enter, Home/End, PageUp/PageDown)
- Multi-cell selection with Shift
- Custom cell renderers (badges, colors, formatting)
- Copy/paste support

**Usage Patterns**:
```tsx
<ExchangesGrid
  exchanges={exchanges}
  type="technosphere"
  onRemoveExchange={(index) => handleRemove(index)}
  onUpdateExchange={(index, field, value) => handleUpdate(index, field, value)}
  height={600}
  isActive={activeGrid === 'technosphere'}
  onFocus={() => setActiveGrid('technosphere')}
/>
```

**Applications**:
- Activity exchanges (production, technosphere, biosphere)
- Characterization factors (CF) tables
- Parameter tables (project, database, activity parameters)
- LCA setup tables (reference flows, impact categories)
- Scenario comparison tables
- Calculation results tables

---

### 2. ✅ Fuzzy Search System (IMPLEMENTED)
**Library**: `fuse.js`

**Features**:
- Fast fuzzy matching with configurable threshold
- Multi-field search
- Score-based ranking
- Client-side instant feedback

**Enhancement Needed**:
- Server-side search for databases >100k activities
- Search result highlighting
- Advanced filters panel

**Applications**:
- Activity search across databases
- Method/impact category selection
- Database/project filtering
- Parameter search
- History search

---

### 3. ✅ Graph Visualization System (IMPLEMENTED)
**Library**: `@xyflow/react` (React Flow v12)

**Features**:
- Custom activity nodes with metadata
- Editable edges (drag to reconnect, edit amounts)
- Interactive exploration (zoom, pan, minimap)
- Custom layouts (hierarchical, force-directed)
- Collapse/expand groups

**Enhancements Needed**:
- Force-directed layout with `d3-force` for automatic positioning
- Node grouping/clustering for large graphs (>100 nodes)
- Edge bundling for complex networks
- Custom edge styles (dotted for cutoff, colored by impact)
- Sankey diagram mode for flow visualization

**Applications**:
- Supply chain visualization (Graph Explorer)
- Contribution analysis (impact pathways)
- Process flow diagrams
- Circular economy analysis (loops, recycling)
- Material/energy flow accounting

---

### 4. ⚠️ Flexible Dockable Layout System (NEEDS IMPLEMENTATION)

**Desktop AB Feature**: Main window with dockable panels that can be rearranged, split, and tabbed

**Recommended Library**: **Dockview** (Modern, zero dependencies, best for 2024-2025)

**Why Dockview over alternatives**:
| Library | Downloads/week | Stars | Dependencies | TypeScript | Modern |
|---------|----------------|-------|--------------|------------|---------|
| **dockview** | 20,904 | 2,740 | **Zero** | ✅ Native | ✅ 2024 |
| FlexLayout | 36,815 | 1,162 | Several | ⚠️ Types | ⚠️ 2020 |
| rc-dock | 5,276 | 763 | React only | ⚠️ Types | ⚠️ 2019 |
| react-mosaic | 19,699 | 4,601 | Several | ⚠️ Types | ⚠️ 2018 |

**Features Needed**:
- Drag-and-drop panel rearrangement
- Split vertically/horizontally
- Tabs for multiple documents in same panel
- Save/restore layout state (localStorage/backend)
- Floating windows (desktop app via Tauri)
- Minimize/maximize panels
- Predefined layouts for workflows

**Installation**:
```bash
npm install dockview
```

**Proposed Layout Structure**:
```tsx
import { DockviewReact, DockviewReadyEvent } from 'dockview'

<DockviewReact
  onReady={(event: DockviewReadyEvent) => {
    event.api.addPanel({
      id: 'projects',
      component: 'projectsPanel',
      title: 'Projects',
    })

    event.api.addPanel({
      id: 'databases',
      component: 'databasesPanel',
      title: 'Databases',
      position: { referencePanel: 'projects', direction: 'below' }
    })

    event.api.addPanel({
      id: 'activities',
      component: 'activitiesPanel',
      title: 'Activities',
      position: { referencePanel: 'projects', direction: 'right' }
    })
  }}
  components={{
    projectsPanel: ProjectsPanel,
    databasesPanel: DatabasesPanel,
    activitiesPanel: ActivitiesPanel,
  }}
/>
```

**Default Layouts to Provide**:
1. **Browser Layout**: Left sidebar (projects/databases) + Activities center + Detail right
2. **Graph Explorer Layout**: Full-width graph + floating detail panel
3. **LCA Setup Layout**: Setup configuration left + Results center + Charts right
4. **Scenario Comparison Layout**: Split view with 2+ scenarios side-by-side
5. **Import/Export Layout**: File browser + Preview + Mapping configuration

**Applications**:
- Main application layout
- Multi-document interface
- Custom workflows for different users
- Desktop app multi-window support

---

### 5. ⚠️ Advanced Search & Filter System (NEEDS ENHANCEMENT)

**Desktop AB Feature**: Advanced search with filters for database, location, category, etc.

**Current Status**: Basic fuzzy search

**Enhancements Needed**:

#### A. Multi-Faceted Search
```tsx
interface SearchFilters {
  query: string                              // Fuzzy text search
  databases?: string[]                       // Database filter
  locations?: string[]                       // Location filter (country codes)
  units?: string[]                           // Unit filter
  categories?: string[]                      // ISIC classification
  exchangeTypes?: ('technosphere' | 'biosphere' | 'production')[]
  hasParameters?: boolean                    // Has parameters/formulas
  hasUncertainty?: boolean                   // Has uncertainty data
  dateRange?: { start: Date, end: Date }    // Temporal filtering
}

<AdvancedSearchPanel
  filters={filters}
  onFiltersChange={setFilters}
  onSearch={handleSearch}
  availableOptions={{
    databases: allDatabases,
    locations: ISO_COUNTRIES,
    units: standardUnits,
  }}
/>
```

#### B. Command Palette (like VS Code Cmd+K)
**Library**: `cmdk` (already installed! ✅)

```tsx
import { Command } from 'cmdk'

<Command.Dialog open={open} onOpenChange={setOpen}>
  <Command.Input placeholder="Type a command or search..." />
  <Command.List>
    <Command.Group heading="Quick Actions">
      <Command.Item onSelect={() => createNewProject()}>
        <Plus /> New Project
      </Command.Item>
      <Command.Item onSelect={() => importDatabase()}>
        <Upload /> Import Database
      </Command.Item>
      <Command.Item onSelect={() => runLCACalculation()}>
        <Calculator /> Run LCA Calculation
      </Command.Item>
    </Command.Group>

    <Command.Group heading="Recent Activities">
      {recentActivities.map(activity => (
        <Command.Item key={activity.code} onSelect={() => openActivity(activity)}>
          <FileText /> {activity.name}
        </Command.Item>
      ))}
    </Command.Group>

    <Command.Group heading="Navigate">
      <Command.Item onSelect={() => goToPanel('graph-explorer')}>
        <Network /> Graph Explorer
      </Command.Item>
      <Command.Item onSelect={() => goToPanel('lca-results')}>
        <BarChart /> LCA Results
      </Command.Item>
    </Command.Group>
  </Command.List>
</Command.Dialog>
```

**Keyboard Shortcut**: Cmd/Ctrl+K

**Applications**:
- Quick navigation
- Recent items access
- Command discovery
- Power user workflows

---

### 6. ⚠️ Form & Validation System (NEEDS STANDARDIZATION)

**Desktop AB Feature**: Wizards for database import, project creation, settings, etc.

**Recommended Library**: **React Hook Form** (Best for 2024-2025)

**Why React Hook Form**:
- ✅ Best performance (minimal re-renders)
- ✅ Zero dependencies
- ✅ Growing fastest (modern hooks-based)
- ✅ Excellent TypeScript support
- ✅ Native integration with `zod` (already installed!)

**Alternative Comparison**:
| Library | Performance | Bundle Size | Re-renders | TypeScript | Trend |
|---------|-------------|-------------|------------|------------|-------|
| **react-hook-form** | ⭐⭐⭐⭐⭐ | 8.9KB | Minimal | ✅ Native | 📈 Growing |
| formik | ⭐⭐⭐ | 14KB | Whole form | ⚠️ Types | 📉 Stable |
| final-form | ⭐⭐⭐⭐ | 3.2KB | Observer | ⚠️ Types | 📉 Declining |

**Installation**:
```bash
npm install react-hook-form @hookform/resolvers
```

**Usage Pattern**:
```tsx
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

const activitySchema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  code: z.string().min(1, 'Code is required'),
  unit: z.string().min(1, 'Unit is required'),
  location: z.string().optional(),
  comment: z.string().optional(),
  exchanges: z.array(z.object({
    amount: z.number().min(0),
    unit: z.string(),
    input: z.string(),
  }))
})

type ActivityFormData = z.infer<typeof activitySchema>

function ActivityForm({ activity }: { activity?: Activity }) {
  const form = useForm<ActivityFormData>({
    resolver: zodResolver(activitySchema),
    defaultValues: activity || {},
  })

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Activity Name</FormLabel>
            <FormControl>
              <Input {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Array fields for exchanges */}
      <FormArray
        control={form.control}
        name="exchanges"
        render={({ fields, append, remove }) => (
          <div>
            {fields.map((field, index) => (
              <ExchangeFieldGroup key={field.id} index={index} remove={remove} />
            ))}
            <Button type="button" onClick={() => append({ amount: 0, unit: '', input: '' })}>
              Add Exchange
            </Button>
          </div>
        )}
      />

      <Button type="submit">Save Activity</Button>
    </form>
  )
}
```

**Reusable Form Components**:
- `<FormField>` - Text input with label + error
- `<FormSelect>` - Dropdown with search
- `<FormCombobox>` - Autocomplete dropdown
- `<FormNumber>` - Number input with validation
- `<FormTextarea>` - Multi-line text
- `<FormFileUpload>` - File picker with drag & drop
- `<FormArray>` - Dynamic array of fields
- `<FormDatePicker>` - Date selection
- `<FormCheckbox>` - Checkbox with label

**Applications**:
- Create/edit activities
- Database import wizard
- Project settings
- LCA setup configuration
- Parameter management
- Method configuration

---

### 7. ⚠️ Impact Assessment Visualization (NEEDS EXPANSION)

**Desktop AB Feature**: Multiple chart types for LCIA results, contribution analysis, Monte Carlo

**Current Status**: Basic charts with `recharts`

**Recommended Chart Types**:

#### A. LCIA Results
```tsx
// Comparison across impact categories
<BarChart data={impacts}>
  <Bar dataKey="score" fill="#3b82f6" />
</BarChart>

// Contribution analysis (horizontal)
<BarChart layout="horizontal" data={topContributors}>
  <Bar dataKey="contribution" fill="#10b981" />
</BarChart>

// Multi-scenario comparison
<BarChart data={scenarios}>
  <Bar dataKey="baseline" stackId="a" fill="#3b82f6" />
  <Bar dataKey="alternative" stackId="a" fill="#10b981" />
</BarChart>

// Multi-criteria radar
<RadarChart data={criteriaScores}>
  <PolarGrid />
  <PolarAngleAxis dataKey="category" />
  <Radar name="Product A" dataKey="A" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.6} />
  <Radar name="Product B" dataKey="B" stroke="#10b981" fill="#10b981" fillOpacity={0.6} />
</RadarChart>
```

#### B. Sankey Diagrams (Flow Visualization)
**New Library Needed**: `react-flow` has Sankey support via custom nodes

```tsx
import { ReactFlow } from '@xyflow/react'
import { SankeyNode, SankeyEdge } from './custom-sankey'

<ReactFlow
  nodes={sankeyNodes}
  edges={sankeyEdges}
  nodeTypes={{ sankey: SankeyNode }}
  edgeTypes={{ sankey: SankeyEdge }}
  fitView
/>
```

#### C. Monte Carlo Results
```tsx
// Histogram with confidence intervals
<BarChart data={distribution}>
  <Bar dataKey="frequency" fill="#3b82f6" />
  <ReferenceLine x={p05} stroke="red" label="5th percentile" />
  <ReferenceLine x={p95} stroke="red" label="95th percentile" />
</BarChart>

// Box plot for uncertainty ranges
<BoxPlot data={uncertaintyRanges} />
```

#### D. Treemap (Hierarchical Contribution)
```tsx
<Treemap
  data={hierarchicalContribution}
  dataKey="value"
  aspectRatio={4/3}
  stroke="#fff"
  fill="#3b82f6"
>
  <Tooltip />
</Treemap>
```

**Applications**:
- LCA results visualization
- Contribution analysis
- Scenario comparison
- Uncertainty analysis
- Sensitivity analysis

---

### 8. ⚠️ Drag & Drop System (PARTIAL - DnD Kit installed)

**Desktop AB Feature**: Drag-and-drop for reordering, adding exchanges, etc.

**Library**: `@dnd-kit/core` + `@dnd-kit/sortable` (already installed! ✅)

**Features to Build**:

#### A. Reorderable Lists
```tsx
import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'

function SortableExchangeRow({ exchange }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: exchange.id
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      {exchange.name}
    </div>
  )
}

function ExchangesList({ exchanges }) {
  return (
    <DndContext collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={exchanges} strategy={verticalListSortingStrategy}>
        {exchanges.map(exchange => (
          <SortableExchangeRow key={exchange.id} exchange={exchange} />
        ))}
      </SortableContext>
    </DndContext>
  )
}
```

#### B. Drag-to-Add Workflows
- Drag activity from list → Drop on graph to add node
- Drag database → Drop on activity to add exchange
- Drag method → Drop on calculation setup to add impact category

#### C. Drag-to-Connect
- Drag activity → Drop on another to create exchange link
- Drag output → Drop on input to connect flows

**Applications**:
- Reorder exchanges, parameters, impact categories
- Build LCA setups interactively
- Graph editing (add nodes, connect flows)
- Scenario building

---

### 9. ✅ Notification System (IMPLEMENTED)
**Library**: `sonner` (excellent choice! ✅)

**Current Usage**: Basic toasts for success/error

**Enhancement Patterns**:

```tsx
// Loading → Success/Error pattern
async function saveActivity() {
  const toastId = toast.loading('Saving activity...')

  try {
    await api.saveActivity(activity)
    toast.success('Activity saved successfully', { id: toastId })
  } catch (error) {
    toast.error(`Failed: ${error.message}`, { id: toastId })
  }
}

// Promise-based pattern
toast.promise(
  api.calculateLCA(activityId, methodId),
  {
    loading: 'Running LCA calculation...',
    success: (result) => `Complete: ${result.score.toFixed(2)} kg CO2-eq`,
    error: 'Calculation failed',
  }
)

// Action toasts (with undo)
toast('Activity deleted', {
  action: {
    label: 'Undo',
    onClick: () => restoreActivity(activity)
  },
  duration: 5000
})

// Progress updates
const toastId = toast.loading('Importing database... 0%')
// Later:
toast.loading('Importing database... 45%', { id: toastId })
// Finally:
toast.success('Database imported successfully', { id: toastId })
```

**Applications**:
- All CRUD operations feedback
- Long-running operations (imports, calculations)
- Background sync status
- Undo/redo notifications

---

### 10. ⚠️ Export System (NEEDS IMPLEMENTATION)

**Desktop AB Feature**: Export to Excel, CSV, CSV (with metadata)

**Recommended Library**: **ExcelJS** (Better alternative to SheetJS for 2024-2025)

**Why ExcelJS over xlsx (SheetJS)**:
- ✅ No security vulnerabilities (xlsx has known CVE issues)
- ✅ Advanced features (styling, formulas, merged cells)
- ✅ Actively maintained (2024 updates)
- ✅ Better TypeScript support
- ✅ No "pro" features paywall

**Installation**:
```bash
npm install exceljs
npm install --save-dev @types/exceljs
```

**Usage Pattern**:
```tsx
import ExcelJS from 'exceljs'

async function exportActivitiesToExcel(activities: Activity[]) {
  const workbook = new ExcelJS.Workbook()
  const worksheet = workbook.addWorksheet('Activities')

  // Define columns
  worksheet.columns = [
    { header: 'Name', key: 'name', width: 50 },
    { header: 'Code', key: 'code', width: 20 },
    { header: 'Database', key: 'database', width: 30 },
    { header: 'Location', key: 'location', width: 15 },
    { header: 'Unit', key: 'unit', width: 15 },
  ]

  // Add rows
  activities.forEach(activity => {
    worksheet.addRow({
      name: activity.name,
      code: activity.code,
      database: activity.database,
      location: activity.location,
      unit: activity.unit,
    })
  })

  // Style header row
  worksheet.getRow(1).font = { bold: true }
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE0E0E0' }
  }

  // Auto-filter
  worksheet.autoFilter = {
    from: 'A1',
    to: 'E1',
  }

  // Generate buffer and download
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'activities.xlsx'
  a.click()
  URL.revokeObjectURL(url)
}
```

**Export Formats**:

#### A. Excel (.xlsx)
- Activities, exchanges, parameters
- LCA results with formatting
- Multiple worksheets (summary + details)

#### B. CSV
```tsx
function exportToCSV(data: any[], filename: string) {
  const headers = Object.keys(data[0])
  const csv = [
    headers.join(','),
    ...data.map(row => headers.map(h => JSON.stringify(row[h] ?? '')).join(','))
  ].join('\n')

  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
```

#### C. PDF Reports
**Library**: `jspdf` + `jspdf-autotable`

```tsx
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

function exportLCAReport(activity: Activity, results: LCAResults) {
  const doc = new jsPDF()

  // Title
  doc.setFontSize(20)
  doc.text('LCA Report', 14, 20)

  // Activity info
  doc.setFontSize(12)
  doc.text(`Activity: ${activity.name}`, 14, 35)
  doc.text(`Database: ${activity.database}`, 14, 42)
  doc.text(`Location: ${activity.location}`, 14, 49)

  // Results table
  autoTable(doc, {
    head: [['Impact Category', 'Score', 'Unit']],
    body: results.impacts.map(i => [i.category, i.score.toFixed(4), i.unit]),
    startY: 60,
    theme: 'grid',
    headStyles: { fillColor: [59, 130, 246] },
  })

  // Chart (if canvas available)
  if (chartCanvasRef.current) {
    const chartImage = chartCanvasRef.current.toDataURL('image/png')
    doc.addPage()
    doc.text('Impact Assessment', 14, 20)
    doc.addImage(chartImage, 'PNG', 14, 30, 180, 100)
  }

  doc.save('lca-report.pdf')
}
```

**Applications**:
- Export activities/databases for external analysis
- Share calculation results
- Generate reports for stakeholders
- Backup data

---

### 11. ⚠️ Import System (NEEDS EXPANSION)

**Desktop AB Feature**: Import ecospold2, Excel, brightway packages

**Current Status**: Basic database import

**Import Formats**:

#### A. Ecospold2 (.xml) - Most common LCA format
- Already supported in Brightway2 backend (`bw2io`)
- Frontend: File upload → Progress indicator → Preview → Confirm

#### B. Excel Import (.xlsx)
**Use ExcelJS to parse**:

```tsx
import ExcelJS from 'exceljs'

async function parseExcelFile(file: File): Promise<Activity[]> {
  const workbook = new ExcelJS.Workbook()
  const buffer = await file.arrayBuffer()
  await workbook.xlsx.load(buffer)

  const worksheet = workbook.getWorksheet(1)
  const activities: Activity[] = []

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return // Skip header

    activities.push({
      name: row.getCell(1).value as string,
      code: row.getCell(2).value as string || generateCode(),
      database: row.getCell(3).value as string,
      location: row.getCell(4).value as string,
      unit: row.getCell(5).value as string,
    })
  })

  return activities
}
```

#### C. SimaPro CSV
- Brightway2 supports via `bw2io`

**Recommended UI Flow**:
1. **Upload**: Drag & drop or file picker
2. **Parse**: Show progress, detect format
3. **Preview**: Show parsed data in editable grid
4. **Map**: Map columns to fields (if custom format)
5. **Validate**: Check required fields, show errors inline
6. **Import**: Send to backend with progress tracking
7. **Success**: Navigate to imported database

**Applications**:
- Import ecoinvent, ELCD databases
- Import custom activity data from Excel
- Bulk import exchanges
- Import LCIA methods

---

### 12. ⚠️ Keyboard Shortcuts System (NEEDS IMPLEMENTATION)

**Desktop AB Feature**: Keyboard shortcuts for common actions (not comprehensive)

**Recommended Library**: `react-hotkeys-hook`

**Installation**:
```bash
npm install react-hotkeys-hook
```

**Proposed Shortcuts**:

#### Global Shortcuts
```tsx
import { useHotkeys } from 'react-hotkeys-hook'

// Command palette
useHotkeys('mod+k', () => setCommandPaletteOpen(true))

// Save
useHotkeys('mod+s', (e) => {
  e.preventDefault()
  saveCurrentActivity()
})

// Search
useHotkeys('mod+f', () => focusSearch())

// New activity
useHotkeys('mod+n', () => createNewActivity())

// Undo/Redo
useHotkeys('mod+z', () => undo())
useHotkeys('mod+shift+z', () => redo())

// Close modal/panel
useHotkeys('escape', () => closeActiveModal())

// Help
useHotkeys('mod+/', () => showKeyboardShortcuts())
```

#### Context-Specific Shortcuts
```tsx
// In Activity Detail
useHotkeys('e', () => startEditing(), {
  enabled: isActivitySelected && !isEditing,
  scopes: ['activity-detail']
})

useHotkeys('d', () => duplicateActivity(), {
  enabled: isActivitySelected,
  scopes: ['activity-detail']
})

// In Graph View
useHotkeys('space', () => fitViewToGraph(), { scopes: ['graph'] })
useHotkeys('plus', () => zoomIn(), { scopes: ['graph'] })
useHotkeys('minus', () => zoomOut(), { scopes: ['graph'] })
```

**Shortcut Help Dialog**:
```tsx
<Dialog open={showShortcuts}>
  <DialogContent className="max-w-2xl">
    <DialogTitle>Keyboard Shortcuts</DialogTitle>

    <div className="grid grid-cols-2 gap-8">
      <ShortcutGroup title="Global">
        <Shortcut keys={['⌘', 'K']} description="Command palette" />
        <Shortcut keys={['⌘', 'S']} description="Save" />
        <Shortcut keys={['⌘', 'F']} description="Focus search" />
        <Shortcut keys={['⌘', 'N']} description="New activity" />
      </ShortcutGroup>

      <ShortcutGroup title="Navigation">
        <Shortcut keys={['↑', '↓']} description="Navigate list" />
        <Shortcut keys={['Tab']} description="Next field" />
        <Shortcut keys={['Enter']} description="Open/Edit" />
        <Shortcut keys={['Esc']} description="Cancel/Close" />
      </ShortcutGroup>

      <ShortcutGroup title="Editing">
        <Shortcut keys={['⌘', 'Z']} description="Undo" />
        <Shortcut keys={['⌘', '⇧', 'Z']} description="Redo" />
        <Shortcut keys={['E']} description="Edit activity" />
        <Shortcut keys={['D']} description="Duplicate" />
      </ShortcutGroup>

      <ShortcutGroup title="Graph View">
        <Shortcut keys={['Space']} description="Fit view" />
        <Shortcut keys={['+']} description="Zoom in" />
        <Shortcut keys={['-']} description="Zoom out" />
      </ShortcutGroup>
    </div>
  </DialogContent>
</Dialog>
```

**Applications**:
- Power user workflows
- Accessibility (keyboard-only)
- Speed up repetitive tasks
- Professional tool feel

---

### 13. ⚠️ Calculation Engine Integration (NEEDS ENHANCEMENT)

**Desktop AB Feature**: LCA Setup wizard, Monte Carlo, Contribution Analysis, GSA

**Current Status**: Basic LCA calculation endpoint

**Architecture**:

#### A. LCA Setup Configuration
```tsx
interface LCASetup {
  name: string
  referenceFflows: Array<{
    activity: Activity
    amount: number
  }>
  impactCategories: Array<{
    method: string
    categories: string[]
  }>
  calculationType: 'simple' | 'montecarlo' | 'scenarios'
  monteCarloIterations?: number
  scenarioData?: ScenarioMatrix
}

<LCASetupWizard
  onComplete={(setup) => runCalculation(setup)}
/>
```

#### B. Calculation Progress (WebSocket or Polling)
```tsx
// Option 1: Polling
const { data: calculation } = useQuery({
  queryKey: ['calculation', calculationId],
  queryFn: () => api.getCalculation(calculationId),
  refetchInterval: (data) =>
    data?.status === 'running' ? 1000 : false,
})

// Option 2: WebSocket (better for long-running)
useEffect(() => {
  const ws = new WebSocket(`ws://api/calculations/${calculationId}`)

  ws.onmessage = (event) => {
    const progress = JSON.parse(event.data)
    setProgress(progress.percentage)

    if (progress.status === 'complete') {
      setResults(progress.results)
      ws.close()
    }
  }

  return () => ws.close()
}, [calculationId])

<Progress value={progress} max={100} />
```

#### C. Results Display
```tsx
<LCAResultsView>
  {/* Overview */}
  <ResultsOverview impacts={results.impacts} />

  {/* Contribution Analysis */}
  <ContributionChart
    data={results.topContributors}
    type="horizontal-bar"
  />

  {/* Sankey Diagram */}
  <SankeyDiagram
    flows={results.flows}
    cutoff={0.01}
  />

  {/* Data Table */}
  <ResultsTable
    data={results.detailedResults}
    exportable
  />
</LCAResultsView>
```

**Applications**:
- LCA calculations
- Monte Carlo simulation
- Contribution analysis
- Scenario comparison
- Global Sensitivity Analysis (GSA)

---

## Missing Features from Desktop Activity Browser

Based on analysis of the desktop Activity Browser source code, here are critical features we need:

### 1. **Parameters System** ⚠️ CRITICAL
**Desktop AB**: Project, Database, and Activity-level parameters with formulas

**Implementation Needed**:
- Parameter tables (editable grid)
- Formula editor with syntax highlighting
- Parameter dependencies graph
- Scenario manager (parameter sets)

```tsx
<ParametersPanel>
  <ParameterTable
    level="project" // or "database" or "activity"
    parameters={parameters}
    onUpdate={updateParameter}
    onAddFormula={openFormulaEditor}
  />

  <ScenarioManager
    scenarios={scenarios}
    onCreateScenario={createScenario}
    onApplyScenario={applyScenario}
  />
</ParametersPanel>
```

### 2. **Activity History** ⚠️ HIGH PRIORITY
**Desktop AB**: Track recently viewed activities

**Implementation**:
```tsx
interface ActivityHistory {
  activity: Activity
  timestamp: Date
  action: 'viewed' | 'edited' | 'duplicated'
}

<HistoryPanel>
  {history.map(item => (
    <HistoryItem
      key={item.timestamp.toISOString()}
      activity={item.activity}
      action={item.action}
      onClick={() => openActivity(item.activity)}
    />
  ))}
</HistoryPanel>
```

### 3. **Uncertainty Editor** ⚠️ HIGH PRIORITY
**Desktop AB**: Edit uncertainty distributions for exchanges and parameters

**Implementation**:
```tsx
interface UncertaintyData {
  type: 'none' | 'lognormal' | 'normal' | 'uniform' | 'triangular' | 'beta'
  amount: number
  loc?: number
  scale?: number
  minimum?: number
  maximum?: number
  mode?: number
}

<UncertaintyEditorDialog
  exchange={selectedExchange}
  uncertainty={exchange.uncertainty}
  onSave={updateUncertainty}
>
  <UncertaintyTypeSelector />
  <UncertaintyParametersForm />
  <UncertaintyVisualization /> {/* Show distribution curve */}
</UncertaintyEditorDialog>
```

### 4. **Plugin System** ⚠️ MEDIUM PRIORITY
**Desktop AB**: Extend functionality via plugins

**Implementation**:
```tsx
interface Plugin {
  id: string
  name: string
  version: string
  description: string
  author: string
  hooks: {
    onActivityOpen?: (activity: Activity) => void
    onCalculationComplete?: (results: LCAResults) => void
    addMenuItem?: () => MenuItem[]
    addPanel?: () => React.ComponentType
  }
}

const pluginSystem = new PluginSystem()
pluginSystem.registerPlugin(myPlugin)
```

### 5. **Characterization Factors (CF) Editor** ⚠️ MEDIUM PRIORITY
**Desktop AB**: Edit LCIA methods and CFs

**Implementation**:
```tsx
<CharacterizationFactorsPanel>
  <MethodSelector methods={availableMethods} />

  <CFTable
    method={selectedMethod}
    factors={characterizationFactors}
    onEditCF={openCFEditor}
  />

  <CFEditorDialog
    factor={selectedFactor}
    onSave={updateCF}
  />
</CharacterizationFactorsPanel>
```

### 6. **Biosphere Update** ⚠️ LOW PRIORITY
**Desktop AB**: Update biosphere database

**Implementation**: Backend endpoint + frontend wizard

### 7. **Project Import/Export** ✅ PLANNED
**Desktop AB**: Export entire project as .bw2package

**Implementation**: Already in roadmap

### 8. **Database Relink** ⚠️ MEDIUM PRIORITY
**Desktop AB**: Relink exchanges when database changes

**Implementation**:
```tsx
<RelinkDialog
  database={targetDatabase}
  brokenLinks={findBrokenLinks(database)}
  onRelink={relinkExchanges}
/>
```

---

## Modern Library Recommendations

### Summary of Library Choices

| Category | Recommended Library | Alternative | Status |
|----------|---------------------|-------------|--------|
| **Dockable Layout** | **dockview** | FlexLayout, rc-dock | ⚠️ Install |
| **Forms** | **react-hook-form** + **zod** | formik | ⚠️ Install RHF |
| **Excel Export** | **ExcelJS** | xlsx (SheetJS) | ⚠️ Install |
| **Keyboard Shortcuts** | **react-hotkeys-hook** | - | ⚠️ Install |
| **Editable Grid** | **@rowsncolumns/grid** | TanStack Table | ✅ Installed |
| **Search** | **fuse.js** | - | ✅ Installed |
| **Graph** | **@xyflow/react** | - | ✅ Installed |
| **Charts** | **recharts** | visx, chart.js | ✅ Installed |
| **Drag & Drop** | **@dnd-kit/core** | react-dnd | ✅ Installed |
| **Command Palette** | **cmdk** | - | ✅ Installed |
| **Notifications** | **sonner** | react-toastify | ✅ Installed |

### Installation Commands

```bash
# Required installations
npm install dockview
npm install react-hook-form @hookform/resolvers
npm install exceljs
npm install --save-dev @types/exceljs
npm install react-hotkeys-hook

# Optional enhancements
npm install jspdf jspdf-autotable  # PDF reports
npm install @types/jspdf           # TypeScript types
```

---

## Complete Application Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                      Application Shell (MainLayout)                  │
│  - Menu Bar (Project, View, Tools, Help)                            │
│  - Status Bar (Current project, notifications)                      │
│  - Command Palette (Cmd+K)                                          │
│  - Keyboard Shortcuts System                                        │
│  - Global Notifications (Toast)                                     │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      Dockable Layout System (Dockview)               │
│  - Save/restore layouts                                             │
│  - Drag-and-drop rearrangement                                      │
│  - Tabs for multi-document interface                                │
│  - Predefined layouts (Browser, Graph, LCA, Comparison)             │
└─────────────────────────────────────────────────────────────────────┘
                                │
                ┌───────────────┼───────────────┬───────────────┐
                ▼               ▼               ▼               ▼
    ┌───────────────────┐ ┌────────────┐ ┌─────────────┐ ┌──────────┐
    │  Browser Module   │ │ Graph Mod  │ │  LCA Mod    │ │ Params   │
    │  - Projects       │ │ - Explorer │ │ - Setup     │ │ - Editor │
    │  - Databases      │ │ - Sankey   │ │ - Results   │ │ - Wizard │
    │  - Activities     │ │ - Network  │ │ - Charts    │ │ - Scenarios │
    │  - Detail         │ │            │ │ - Reports   │ │          │
    │  - History        │ │            │ │ - Monte C   │ │          │
    └───────────────────┘ └────────────┘ └─────────────┘ └──────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      Core Building Blocks                            │
│  ✅ Editable Grid         ⚠️  Dockable Layouts                       │
│  ✅ Fuzzy Search          ⚠️  Form System (RHF)                      │
│  ✅ Graph Visualization   ⚠️  Keyboard Shortcuts                     │
│  ✅ Notification System   ⚠️  Export System (ExcelJS)                │
│  ✅ Command Palette       ⚠️  Parameters System                      │
│  ✅ Drag & Drop           ⚠️  Uncertainty Editor                     │
│  ✅ Charts (Recharts)     ⚠️  Plugin System                          │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      State Management Layer                          │
│  - Zustand (Global State: project, layout, settings)                │
│  - TanStack Query (Server State: activities, databases, results)    │
│  - React State (Local UI: modals, forms, selections)                │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      Backend API (FastAPI)                           │
│  - Coordinator (HTTP endpoints, JWT auth)                           │
│  - Process Manager (Multi-user worker processes)                    │
│  - Worker Processes (Brightway2 operations)                         │
│  - Redis (Session management, caching)                              │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Implementation Roadmap

### Phase 1: Foundation (Weeks 1-2) ⚠️ CRITICAL

**Goal**: Core infrastructure for flexible, professional UX

1. **Dockable Layout System** (dockview)
   - Install and configure dockview
   - Create default layouts (Browser, Graph, LCA, Comparison)
   - Implement save/restore layout to localStorage
   - Add layout switcher UI

2. **Keyboard Shortcuts** (react-hotkeys-hook)
   - Install library
   - Define global shortcuts (Cmd+K, Cmd+S, Cmd+F, etc.)
   - Implement shortcut help dialog (Cmd+/)
   - Add context-specific shortcuts

3. **Command Palette Enhancement**
   - Build comprehensive command system (cmdk already installed)
   - Add recent items tracking
   - Add contextual commands
   - Integrate with keyboard shortcuts

4. **Form System Standardization** (react-hook-form + zod)
   - Install react-hook-form
   - Create reusable form components
   - Standardize all forms (create/edit activities, settings, etc.)
   - Add validation schemas with zod

**Success Criteria**:
- ✅ Panels can be rearranged, split, tabbed
- ✅ Cmd+K opens command palette
- ✅ All keyboard shortcuts work
- ✅ All forms use react-hook-form
- ✅ Layouts persist across sessions

---

### Phase 2: Advanced Features (Weeks 3-4)

1. **Export System** (ExcelJS)
   - Install ExcelJS
   - Implement Excel export (activities, results)
   - Implement CSV export
   - Implement PDF reports (jspdf)

2. **Advanced Search & Filters**
   - Build multi-faceted search panel
   - Add filter by database, location, unit, category
   - Add search result highlighting
   - Server-side search for large databases

3. **Import System Enhancement**
   - Excel import with column mapping
   - Preview imported data in grid
   - Validation with error highlighting
   - Progress tracking for large imports

4. **Drag & Drop Enhancements**
   - Reorderable lists (exchanges, parameters, methods)
   - Drag-to-add workflows (activity → graph, method → setup)
   - Drag-to-connect (activity → exchange link)

**Success Criteria**:
- ✅ Export activities to Excel with formatting
- ✅ Import activities from Excel
- ✅ Advanced filters work correctly
- ✅ Drag-and-drop for all lists

---

### Phase 3: Parameters & Calculations (Weeks 5-6) ⚠️ HIGH PRIORITY

1. **Parameters System**
   - Parameter tables (project, database, activity)
   - Formula editor with validation
   - Parameter dependencies visualization
   - Scenario manager UI

2. **Uncertainty Editor**
   - Uncertainty type selector
   - Distribution parameters form
   - Uncertainty visualization (chart)
   - Apply to exchanges and parameters

3. **LCA Calculation Enhancement**
   - Setup wizard (multi-step form)
   - Progress tracking (WebSocket)
   - Monte Carlo configuration
   - Scenario comparison UI

4. **Activity History**
   - Track recently viewed/edited activities
   - History panel with search
   - Quick navigation from history

**Success Criteria**:
- ✅ Parameters can be created and managed
- ✅ Formulas can be edited and validated
- ✅ Uncertainty distributions can be configured
- ✅ LCA calculations show real-time progress

---

### Phase 4: Visualization & Analysis (Weeks 7-8)

1. **Chart Library Expansion**
   - Sankey diagrams (flow visualization)
   - Treemap (hierarchical contribution)
   - Radar charts (multi-criteria comparison)
   - Box plots (Monte Carlo results)

2. **Graph Explorer Enhancements**
   - Force-directed layout (d3-force)
   - Node grouping/clustering
   - Edge bundling
   - Custom edge styles (cutoff, impact-colored)

3. **Contribution Analysis**
   - Top contributors chart
   - Hierarchical contribution treemap
   - Impact pathway Sankey

4. **Results Export**
   - Export charts as PNG/SVG
   - Export results to Excel (formatted)
   - Generate PDF reports with charts

**Success Criteria**:
- ✅ Multiple chart types available
- ✅ Graph Explorer has advanced layouts
- ✅ Contribution analysis visualizations work
- ✅ Results can be exported in multiple formats

---

### Phase 5: Polish & Professional Features (Weeks 9-10)

1. **Undo/Redo System**
   - Implement command pattern for all edits
   - Undo/redo stack with Cmd+Z/Cmd+Shift+Z
   - Visual feedback for undo/redo

2. **Characterization Factors Editor**
   - CF table for LCIA methods
   - Edit CF values and uncertainties
   - CF search and filtering

3. **Database Relink System**
   - Detect broken exchange links
   - Relink wizard UI
   - Bulk relink operations

4. **Performance Optimization**
   - Virtual scrolling for large tables
   - Lazy loading for panels
   - Code splitting by module
   - Response caching optimization

**Success Criteria**:
- ✅ Undo/redo works for all operations
- ✅ CF editor functional
- ✅ Database relinking works
- ✅ Performance is excellent (no lag)

---

### Phase 6: Plugin System & Extensibility (Weeks 11-12)

1. **Plugin Architecture**
   - Define plugin API
   - Plugin registry system
   - Plugin hooks (activity open, calculation complete)
   - Plugin UI integration (menu items, panels)

2. **Plugin Manager UI**
   - Browse available plugins
   - Install/uninstall plugins
   - Enable/disable plugins
   - Plugin settings

3. **Example Plugins**
   - Custom chart plugin
   - Custom export format plugin
   - Integration plugin (e.g., Premise)

4. **Documentation**
   - Plugin developer guide
   - API documentation
   - Example plugin templates

**Success Criteria**:
- ✅ Plugin system works
- ✅ Plugins can extend functionality
- ✅ Plugin manager UI functional
- ✅ Documentation complete

---

### Phase 7: Real-Time Collaboration Features (Future)

**Note**: Basic multi-user architecture is already implemented (Phase 2). This phase focuses on advanced collaboration features.

1. **Real-time Collaboration**
   - WebSocket integration
   - Presence indicators (who's viewing what)
   - Real-time activity updates
   - Conflict resolution

2. **Comments & Annotations**
   - Add comments to activities
   - Reply to comments
   - Mention users
   - Comment notifications

3. **Version Control**
   - Track activity changes
   - Revert to previous versions
   - Compare versions
   - Merge changes

**Success Criteria**:
- ✅ Multiple users can collaborate
- ✅ Comments system works
- ✅ Version control functional

---

## Key Design Principles

### 1. **Composability**
Every building block works independently and composes well:
```tsx
<DockviewReact>
  <Panel title="Activities">
    <AdvancedSearch onSearch={setQuery} />
    <EditableGrid data={filteredActivities} />
    <ExportButton data={filteredActivities} formats={['excel', 'csv', 'pdf']} />
  </Panel>
  <Panel title="Graph">
    <GraphView nodes={nodes} edges={edges} />
  </Panel>
</DockviewReact>
```

### 2. **Consistency**
Use the same patterns everywhere:
- All forms use `react-hook-form` + `zod`
- All tables use `@rowsncolumns/grid`
- All search uses `fuse.js`
- All notifications use `sonner`
- All modals use shadcn/ui `Dialog`
- All exports use `ExcelJS`

### 3. **Performance**
- Virtualization for large lists (grids already virtualized)
- Lazy loading for panels (`React.lazy` + `Suspense`)
- Code splitting by module
- Memoization for expensive computations (`useMemo`, `useCallback`)
- Server-side pagination for huge datasets

### 4. **Accessibility**
- Keyboard navigation everywhere
- ARIA labels on all interactive elements
- Focus management in modals
- Screen reader support
- High contrast mode support

### 5. **Testability**
- All components have `data-testid`
- Playwright tests for user flows
- Unit tests for business logic
- Integration tests for API
- Visual regression tests (Storybook snapshots)

---

## Conclusion

This architecture provides a **complete, production-ready foundation** for building a world-class LCA application. The modular building blocks—dockable layouts, editable grids, fuzzy search, graph visualization, forms, exports, keyboard shortcuts—can be combined in infinite ways to support any LCA workflow.

**Next Immediate Steps**:
1. Install **dockview** for flexible layouts
2. Install **react-hook-form** for standardized forms
3. Install **ExcelJS** for robust exports
4. Install **react-hotkeys-hook** for keyboard shortcuts
5. Build command palette with **cmdk** (already installed)

This will transform the Brightway Firefly into a **professional, flexible, and powerful** tool that matches or exceeds the desktop Activity Browser while leveraging modern web technologies.
