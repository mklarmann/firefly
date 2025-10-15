# Remote Project Seeding & LCA Calculations Guide

## Overview

This guide documents the new remote project seeding capabilities and LCA calculation testing infrastructure added to the Web Activity Browser.

## What's New

### 1. Remote Project Installation

**Feature**: Create new Brightway projects pre-seeded with biosphere databases and LCIA methods from remote sources.

**Available Remote Projects**:
- `ecoinvent-3.8-biosphere` - Ecoinvent 3.8 biosphere database
- `ecoinvent-3.9.1-biosphere` - Ecoinvent 3.9.1 biosphere database
- `ecoinvent-3.10-biosphere` - Ecoinvent 3.10 biosphere database (recommended)

Each remote project includes:
- ~4,000+ biosphere flows (emissions, resources)
- 600+ LCIA methods (climate change, eutrophication, acidification, etc.)
- Ready for LCA calculations

### 2. Backend API Endpoints

#### List Available Remote Projects
```http
GET /api/v1/projects/remote
```

**Response**:
```json
[
  {"name": "ecoinvent-3.8-biosphere"},
  {"name": "ecoinvent-3.9.1-biosphere"},
  {"name": "ecoinvent-3.10-biosphere"}
]
```

#### Create Project with Remote Seeding
```http
POST /api/v1/projects/
Content-Type: application/json

{
  "name": "my_new_project",
  "remote_seed": "ecoinvent-3.10-biosphere"  // Optional
}
```

**Response**:
```json
{
  "success": true,
  "project": "my_new_project",
  "num_databases": 1,
  "databases": ["ecoinvent-3.10-biosphere"],
  "message": "Project 'my_new_project' created successfully (seeded from ecoinvent-3.10-biosphere)"
}
```

#### LCA Calculations

The LCA calculation endpoints are already implemented:

**List LCIA Methods**:
```http
GET /api/v1/calculations/methods?project_name=my_project
```

**Calculate LCA**:
```http
POST /api/v1/calculations/lca?project_name=my_project
Content-Type: application/json

{
  "activity_database": "example_energy",
  "activity_code": "electricity_coal",
  "amount": 1.0,
  "method": ["IPCC 2021", "climate change", "GWP 100a"],
  "top_contributions": 10
}
```

**Response**:
```json
{
  "functional_unit": {
    "activity": ["example_energy", "electricity_coal"],
    "activity_name": "Electricity, coal power plant",
    "amount": 1.0,
    "unit": "kWh"
  },
  "method": {
    "name": ["IPCC 2021", "climate change", "GWP 100a"],
    "display_name": "IPCC 2021 - climate change - GWP 100a",
    "unit": "kg CO2-eq"
  },
  "results": {
    "total_score": 1.2,
    "unit": "kg CO2-eq"
  },
  "contributions": [...]
}
```

### 3. Test Fixtures for LCA

**New Test Fixture**: `backend/tests/fixtures/create_lca_test_project.py`

This fixture creates a complete LCA-ready test project:
- Installs ecoinvent-3.10-biosphere (~4,362 flows)
- Adds 3 example energy activities with realistic emissions
- Includes 668 LCIA methods
- Ready for integration tests

**Usage**:
```python
# In test files
from tests.fixtures.create_lca_test_project import (
    create_lca_test_project,
    LCA_TEST_PROJECT_NAME
)

# In pytest fixture
@pytest.fixture(scope="session")
def lca_test_project():
    create_lca_test_project()
    bd.projects.set_current(LCA_TEST_PROJECT_NAME)
    return LCA_TEST_PROJECT_NAME
```

**Create Manually**:
```bash
cd backend
uv run python tests/fixtures/create_lca_test_project.py
```

**Example Activities**:
The fixture creates three activities in the `example_energy` database:
1. **electricity_coal** - High carbon (1.2 kg CO2/kWh)
2. **electricity_solar** - Low carbon (0.05 kg CO2/kWh)
3. **electricity_grid_mix** - 50% coal + 50% solar

These activities have proper biosphere exchanges linked to the ecoinvent biosphere flows, making them suitable for LCA calculations.

## Implementation Details

### Backend Changes

**Modified Files**:
1. `backend/app/services/brightway_service.py`
   - Added `get_remote_projects()` - List available remote projects
   - Added `create_project(name, remote_seed)` - Create project with optional seeding
   - Imports `bw2io.remote` functions

2. `backend/app/api/projects.py`
   - Added `GET /projects/remote` endpoint
   - Added `POST /projects/` endpoint
   - Updated to use new service methods

3. `backend/app/models/project.py`
   - Added `RemoteProject` model
   - Added `ProjectCreate` request model
   - Added `ProjectCreateResponse` response model

**New Files**:
4. `backend/tests/fixtures/create_lca_test_project.py`
   - LCA-ready test project fixture
   - Uses `bw2io.remote.install_project()`
   - Creates example activities with biosphere exchanges

### How Remote Seeding Works

```python
from bw2io.remote import install_project, get_projects

# List available projects
projects = get_projects()
# Returns: {'ecoinvent-3.10-biosphere': 'ecoinvent-3.10-biosphere.bw2.tar.gz', ...}

# Install a remote project
install_project(
    "ecoinvent-3.10-biosphere",  # Remote project key
    "my_local_project",           # Local project name
    overwrite_existing=False
)

# The project is now available locally with all data
bd.projects.set_current("my_local_project")
print(list(bd.databases))  # ['ecoinvent-3.10-biosphere']
print(len(bd.methods))      # 668
```

## Testing Strategy

### Unit Tests
Test the service methods directly:
```python
def test_get_remote_projects():
    projects = brightway_service.get_remote_projects()
    assert len(projects) > 0
    assert any(p['name'] == 'ecoinvent-3.10-biosphere' for p in projects)

def test_create_project_with_seed():
    result = brightway_service.create_project(
        "test_seeded",
        remote_seed="ecoinvent-3.10-biosphere"
    )
    assert result['success'] is True
    assert result['num_databases'] > 0
```

### Integration Tests
Test the API endpoints:
```python
def test_list_remote_projects(client):
    response = client.get("/api/v1/projects/remote")
    assert response.status_code == 200
    projects = response.json()
    assert isinstance(projects, list)

def test_create_project_with_seed(client):
    response = client.post("/api/v1/projects/", json={
        "name": "test_seeded",
        "remote_seed": "ecoinvent-3.10-biosphere"
    })
    assert response.status_code == 201
    data = response.json()
    assert data['success'] is True
```

### E2E Tests (Playwright)
Test the full UI flow:
```typescript
test('should create project with remote seeding', async ({ page }) => {
  // Click "Create Project" button
  await page.getByTestId('create-project-button').click()

  // Fill in project name
  await page.getByTestId('project-name-input').fill('My LCA Project')

  // Select remote seed
  await page.getByTestId('remote-seed-select').click()
  await page.getByText('ecoinvent-3.10-biosphere').click()

  // Create project
  await page.getByTestId('create-project-submit').click()

  // Verify success
  await expect(page.getByText('Project created successfully')).toBeVisible()
  await expect(page.getByTestId('current-project')).toHaveText('My LCA Project')
})

test('should calculate LCA for activity', async ({ page }) => {
  // Navigate to activity
  await page.getByTestId('activity-electricity_coal').click()

  // Click "Calculate LCA" button
  await page.getByTestId('calculate-lca-button').click()

  // Select method
  await page.getByTestId('method-select').click()
  await page.getByText('IPCC 2021 - climate change - GWP 100a').click()

  // Run calculation
  await page.getByTestId('run-lca-button').click()

  // Verify results
  await expect(page.getByTestId('lca-score')).toBeVisible()
  await expect(page.getByTestId('lca-score')).toContain('1.2 kg CO2-eq')
})
```

## Frontend Implementation (TODO)

The frontend UI for remote seeding still needs to be implemented. Here's the planned design:

### Create Project Dialog

**Component**: `frontend/src/components/projects/CreateProjectDialog.tsx`

```typescript
interface CreateProjectDialogProps {
  open: boolean
  onClose: () => void
  onSuccess: (project: string) => void
}

function CreateProjectDialog({ open, onClose, onSuccess }: CreateProjectDialogProps) {
  const [projectName, setProjectName] = useState('')
  const [remoteSeed, setRemoteSeed] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Fetch remote projects
  const { data: remoteProjects } = useQuery({
    queryKey: ['remote-projects'],
    queryFn: async () => {
      const response = await fetch('/api/v1/projects/remote')
      return response.json()
    }
  })

  const handleCreate = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/v1/projects/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: projectName, remote_seed: remoteSeed })
      })
      const data = await response.json()
      onSuccess(data.project)
      onClose()
    } catch (error) {
      // Handle error
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogTitle>Create New Project</DialogTitle>

        <div className="space-y-4">
          <div>
            <Label htmlFor="project-name">Project Name</Label>
            <Input
              id="project-name"
              data-testid="project-name-input"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="remote-seed">Seed from Remote (Optional)</Label>
            <Select
              data-testid="remote-seed-select"
              value={remoteSeed || 'none'}
              onValueChange={(value) => setRemoteSeed(value === 'none' ? null : value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="None (empty project)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None (empty project)</SelectItem>
                {remoteProjects?.map((proj: any) => (
                  <SelectItem key={proj.name} value={proj.name}>
                    {proj.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground mt-1">
              Seeding from remote adds ~4,000 biosphere flows and 600+ LCIA methods.
              First download may take 1-2 minutes.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            data-testid="create-project-submit"
            onClick={handleCreate}
            disabled={!projectName || loading}
          >
            {loading ? 'Creating...' : 'Create Project'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
```

**Where to Add**:
- Add "Create Project" button to Projects page header
- Show dialog when button clicked
- Refresh projects list after successful creation

## Use Cases

### 1. Development Testing
```bash
# Create LCA-ready test project
cd backend
uv run python tests/fixtures/create_lca_test_project.py

# Run backend
uv run uvicorn app.main:app --reload

# Test LCA calculation
curl -X POST http://localhost:8000/api/v1/calculations/lca?project_name=test_lca_calculations \
  -H "Content-Type: application/json" \
  -d '{
    "activity_database": "example_energy",
    "activity_code": "electricity_coal",
    "amount": 1.0,
    "method": ["IPCC 2021", "climate change", "GWP 100a"],
    "top_contributions": 10
  }'
```

### 2. Production Usage
Users can:
1. Click "Create Project" in UI
2. Enter project name
3. Select remote seed (e.g., ecoinvent-3.10-biosphere)
4. Wait 1-2 minutes for download
5. Immediately start working with biosphere flows and LCIA methods

### 3. Integration Testing
```python
# Test LCA calculation with real biosphere data
def test_lca_calculation_integration():
    # Create LCA test project
    create_lca_test_project()
    bd.projects.set_current(LCA_TEST_PROJECT_NAME)

    # Perform calculation
    activity = bd.get_activity(("example_energy", "electricity_coal"))
    method = ('CML v4.8 2016 no LT', 'climate change no LT', 'GWP 100a no LT')

    lca = bw2calc.LCA({activity: 1.0}, method)
    lca.lci()
    lca.lcia()

    # Verify results
    assert lca.score > 0  # Coal should have positive CO2 impact
    assert lca.score > 1.0  # Should be ~1.2 kg CO2-eq
```

## Performance Notes

- **First download**: 1-2 minutes (downloads ~50-100 MB tar.gz file)
- **Subsequent use**: Instant (project cached locally)
- **Cache location**: `$BRIGHTWAY2_DIR/`
- **Remote host**: https://files.brightway.dev/

## Benefits

1. **Faster Testing**: Pre-seeded test projects eliminate manual setup
2. **Realistic Tests**: Real biosphere flows and LCIA methods for integration tests
3. **Better UX**: Users can immediately start LCA work without manual imports
4. **Reproducibility**: Standard reference data across all installations
5. **Onboarding**: New users get productive faster with pre-populated projects

## Next Steps

1. ✅ Backend API endpoints for remote seeding
2. ✅ Test fixtures with remote biosphere
3. ✅ LCA calculation endpoints (already existed)
4. 🔄 Frontend Create Project dialog
5. ⏳ E2E tests for LCA calculation flow
6. ⏳ Documentation update in main README

## Related Documentation

- **Brightway2 Remote Projects**: https://docs.brightway.dev/
- **bw2io.remote API**: Brightway2 I/O module documentation
- **LCIA Methods**: See ecoinvent documentation for method details
- **Backend API Docs**: http://localhost:8000/docs (when running)
