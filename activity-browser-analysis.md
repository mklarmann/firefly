# Activity Browser - Legacy Analysis

## Overview
The Activity Browser is a PySide2/Qt-based desktop application for Life Cycle Assessment (LCA) that builds on the Brightway2 framework. It provides a comprehensive GUI for managing LCA projects, databases, activities, and performing various analyses.

## Core Architecture

### Main Components
- **Main Application**: `application.py` - ABApplication class extending QApplication
- **Main Window**: `layouts/main.py` - MainWindow with left/right panel layout
- **Panels**: Split interface with left panel for navigation and right panel for data display
- **Tables**: Comprehensive table system for displaying and editing data
- **Actions**: Event-driven action system for user interactions

### UI Structure
```
MainWindow
├── LeftPanel (1/4 screen)
│   ├── Project Tab - Project management
│   ├── Impact Categories Tab - Methods management
│   └── History Tab - Action history
└── RightPanel (3/4 screen)
    └── Dynamic tabs for data tables and details
```

### Key Data Models
1. **Projects** - Brightway projects management
2. **Databases** - LCI database management
3. **Activities** - Individual process activities
4. **Exchanges** - Flows between activities (Product, Technosphere, Biosphere, Downstream)
5. **Methods** - Impact assessment methods
6. **Parameters** - Parameterized values

## Brightway Integration

### Core Libraries Used
- `bw2data` - Core data management (projects, databases, activities)
- `bw2io` - Import/export functionality
- `bw2analyzer` - Analysis and calculation features
- `bw2calc` - LCA calculations (implied)

### Key Brightway Concepts
- **Projects**: Top-level containers for related work
- **Databases**: Collections of activities (processes)
- **Activities**: Individual processes with inputs/outputs
- **Exchanges**: Flows between activities with amounts and uncertainty
- **Methods**: Impact characterization methods

## Core Features Analysis

### Project Management
- Project switching and creation
- Data directory management
- Project-specific settings

### Database Management
- Import databases (ecoinvent, custom formats)
- Export databases
- Database browsing and search

### Activity Management
- Activity editing and viewing
- Exchange management (inputs/outputs)
- Uncertainty handling
- Parameter management

### Analysis Features
- LCA calculations
- Contribution analysis
- Sensitivity analysis
- Graph exploration
- Monte Carlo analysis

## Table System Architecture

### Main Table Types
1. **ProjectListWidget** - Dropdown for project selection
2. **ActivitiesBiosphereTable** - Environmental flows
3. **Activity Exchange Tables**:
   - ProductExchangeTable - Main outputs
   - TechnosphereExchangeTable - Material/energy inputs
   - BiosphereExchangeTable - Environmental exchanges
   - DownstreamExchangeTable - Products used by other activities

### Table Features
- Drag-and-drop functionality
- Context menus for actions
- Sorting and filtering
- Inline editing with delegates
- Uncertainty visualization
- Formula support

## Recommended Implementation Strategy

### Phase 1: Core Foundation
- Projects list and selection
- Database list and basic browsing
- Activities list with basic properties
- Simple activity detail view

### Phase 2: Enhanced Features
- Exchange management (inputs/outputs)
- Search and filtering
- Basic editing capabilities

### Phase 3: Advanced Features
- LCA calculations
- Uncertainty handling
- Parameter management
- Import/export functionality

## Technical Insights

### Strengths to Emulate
- Clean separation of concerns (models, views, actions)
- Comprehensive table system with specialized models
- Signal-based communication
- Plugin architecture
- Robust brightway integration

### Areas for Web Modernization
- Replace Qt widgets with React components
- Replace signals with React state management
- REST API for brightway operations
- Modern responsive design
- Better search and filtering UX