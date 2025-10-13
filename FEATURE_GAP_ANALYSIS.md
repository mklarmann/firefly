# Feature Gap Analysis: Web Activity Browser vs Original Activity Browser

**Date**: 2025-01-13
**Current Phase**: Phase 1.5 Complete (Basic browsing functionality)
**Next Phase**: Phase 3 - Advanced Features (LCA Calculations)

## Executive Summary

The current Web Activity Browser implements **basic data browsing** functionality (Phase 1 + 1.5), but lacks the **core LCA calculation and impact assessment features** that make the original Activity Browser a complete LCA tool.

This document identifies the critical gaps and proposes an implementation roadmap for Phase 3.

---

## Current Implementation Status ✅

### What We Have (Phase 1 + 1.5)

✅ **Data Browsing**
- Browse all Brightway projects
- Switch between projects
- View databases in current project
- List activities with pagination (50 per page)
- Fuzzy search activities (typo-tolerant)
- View activity details with exchanges
- Color-coded exchange types (production, technosphere, biosphere)

✅ **Infrastructure**
- FastAPI backend with Brightway2 2.4.7 integration
- React 19 frontend with TypeScript
- Docker Compose deployment (dev + production)
- 29 comprehensive tests (11 backend + 18 E2E)
- Complete documentation (QUICKSTART, DOCKER, README)

✅ **User Experience**
- Responsive design
- Loading states and error handling
- Client-side pagination with full controls
- Real-time search filtering

---

## Missing Features ❌

### Critical Gaps (Phase 3 Priority)

Based on the original Activity Browser and the IMPROVED-IMPLEMENTATION-PLAN.md, here are the **critical missing features**:

#### 1. ❌ LCA Calculations (CRITICAL)

**What's Missing:**
- No way to perform Life Cycle Inventory (LCI) calculations
- No Life Cycle Impact Assessment (LCIA)
- Cannot define functional units (demand)
- Cannot select impact assessment methods
- Cannot view calculated results

**What Users Need:**
```
User Story: As an LCA practitioner, I want to:
1. Select an activity as my functional unit (e.g., "1 kWh of electricity production")
2. Choose an impact method (e.g., "IPCC 2021, GWP 100a")
3. Calculate the life cycle impacts
4. View the total impact score
5. See contribution analysis (which activities contribute most)
```

**Original Activity Browser Has:**
- Fast LCA calculations for multiple reference flows
- Multiple impact categories simultaneously
- Scenario comparison
- Monte Carlo simulations
- Contribution analyses

#### 2. ❌ Impact Assessment Methods (CRITICAL)

**What's Missing:**
- No list of available impact methods (IPCC, ReCiPe, etc.)
- Cannot browse method categories
- No method selection UI
- No method metadata display

**What Users Need:**
```
User Story: As an LCA practitioner, I want to:
1. Browse all available LCIA methods in my project
2. See method metadata (description, unit, version)
3. Select one or more methods for calculation
4. Compare results across different methods
```

**Brightway Has:**
- `bd.methods` - List all available methods
- Method tuples like `('IPCC 2021', 'climate change', 'GWP 100a')`
- Characterization factors for each method

#### 3. ❌ Results Visualization (HIGH PRIORITY)

**What's Missing:**
- No display of LCA results
- No contribution analysis charts
- No comparison views
- No export capabilities

**What Users Need:**
```
User Story: As an LCA practitioner, I want to:
1. See my total impact score clearly (e.g., "42 kg CO2-eq")
2. View a breakdown of contributions by:
   - Activities (top 10 contributors)
   - Exchanges (which flows matter most)
   - Databases (upstream vs downstream)
3. Export results to CSV/Excel
4. Compare multiple scenarios side-by-side
```

**Original Activity Browser Has:**
- Contribution analysis tables
- Sankey diagrams
- Interactive graphs
- Export to Excel/CSV

#### 4. ❌ Inventory Management (MEDIUM PRIORITY)

**What's Missing:**
- Cannot create new activities
- Cannot edit existing activities
- Cannot modify exchanges
- Cannot duplicate activities
- Cannot delete activities

**What Users Need:**
```
User Story: As an LCA practitioner, I want to:
1. Edit activity metadata (name, location, unit)
2. Add/remove/modify exchanges
3. Set exchange amounts and formulas
4. Duplicate an activity to create variations
5. Save changes back to the database
```

**Original Activity Browser Has:**
- Full activity editing
- Exchange editing with formulas
- Parameter support
- Database management

#### 5. ❌ Advanced Features (FUTURE)

**What's Missing:**
- Monte Carlo simulations
- Global sensitivity analysis
- Scenario modeling
- Graph explorer
- Database import/export (ecospold2, SimaPro)
- Parameterized models

---

## Implementation Priority

### Phase 3.1: Basic LCA Calculations (2-3 weeks)

**Must Have:**
1. ✅ List available impact methods
2. ✅ Select functional unit (activity + amount)
3. ✅ Select impact method
4. ✅ Calculate LCI (Life Cycle Inventory)
5. ✅ Calculate LCIA (Impact Assessment)
6. ✅ Display total impact score
7. ✅ Show top 10 activity contributions

**API Endpoints Needed:**
```
GET  /api/v1/methods/                    # List all LCIA methods
GET  /api/v1/methods/{name}/categories   # Get method categories
POST /api/v1/calculations/lca            # Perform LCA calculation
GET  /api/v1/calculations/{id}/results   # Get calculation results
GET  /api/v1/calculations/{id}/contributions  # Get contribution analysis
```

**Frontend Components:**
- LCA Setup Modal (select activity, amount, method)
- Results Dashboard (score display)
- Contribution Table (top contributors)
- Loading indicator (calculations can take time)

### Phase 3.2: Results Visualization (1-2 weeks)

**Must Have:**
1. ✅ Contribution analysis charts (bar/pie)
2. ✅ Results comparison table
3. ✅ Export results to CSV
4. ✅ Save calculation configurations

**UI Components:**
- Charts library (Recharts or Chart.js)
- Export button
- Comparison view

### Phase 3.3: Inventory Management (2-3 weeks)

**Must Have:**
1. ✅ Create new activity
2. ✅ Edit activity metadata
3. ✅ Add/edit/delete exchanges
4. ✅ Duplicate activity
5. ✅ Validation and error handling

**API Endpoints:**
```
POST   /api/v1/activities/              # Create activity
PUT    /api/v1/activities/{db}/{code}   # Update activity
DELETE /api/v1/activities/{db}/{code}   # Delete activity
POST   /api/v1/activities/{db}/{code}/duplicate  # Duplicate
```

### Phase 3.4: Advanced Features (FUTURE)

**Nice to Have:**
- Monte Carlo simulations
- Sensitivity analysis
- Scenario modeling
- Database import/export
- Sankey diagrams

---

## Technical Implementation Details

### Backend Implementation (Python/FastAPI)

#### 1. LCA Calculation Service

**File: `backend/app/services/lca_service.py`**

```python
import bw2data as bd
import bw2calc as bc
from typing import Dict, List, Tuple, Optional

class LCACalculationService:
    """Service for performing LCA calculations using brightway."""

    def get_methods(self) -> List[Dict]:
        """Get all available LCIA methods."""
        methods = []
        for method in bd.methods:
            method_obj = bd.Method(method)
            methods.append({
                "name": method,
                "display_name": " - ".join(method),
                "unit": method_obj.metadata.get("unit", "unknown"),
                "description": method_obj.metadata.get("description", "")
            })
        return methods

    def calculate_lca(
        self,
        activity_key: Tuple[str, str],
        amount: float,
        method: Tuple[str, ...],
    ) -> Dict:
        """
        Perform LCA calculation for given functional unit and method.

        Args:
            activity_key: (database, code) tuple
            amount: Amount of functional unit
            method: Impact method tuple (e.g., ('IPCC 2021', 'GWP 100a'))

        Returns:
            Dictionary with LCA results including score and contributions
        """
        # Get activity
        activity = bd.get_activity(activity_key)

        # Prepare functional unit
        functional_unit = {activity: amount}

        # Prepare LCA inputs
        fu, data_objs, _ = bd.prepare_lca_inputs(
            functional_unit,
            method=method
        )

        # Create LCA object and calculate
        lca = bc.LCA(demand=fu, data_objs=data_objs)
        lca.lci()
        lca.lcia()

        # Get total score
        total_score = lca.score

        # Get method unit
        method_obj = bd.Method(method)
        unit = method_obj.metadata.get("unit", "unknown")

        # Calculate contributions by activity
        contributions = self._calculate_contributions(lca)

        return {
            "functional_unit": {
                "activity": activity_key,
                "activity_name": activity.get("name", ""),
                "amount": amount,
                "unit": activity.get("unit", "")
            },
            "method": {
                "name": method,
                "display_name": " - ".join(method),
                "unit": unit
            },
            "results": {
                "total_score": float(total_score),
                "unit": unit
            },
            "contributions": contributions
        }

    def _calculate_contributions(self, lca, top_n: int = 10) -> List[Dict]:
        """Calculate top N contributing activities."""
        # Get characterized inventory
        characterized_inventory = lca.characterized_inventory

        # Convert to dense array and get contributions
        contributions = []

        # Map activity indices to their contributions
        for activity_index, activity_id in lca.dicts.activity.items():
            # Get contribution for this activity
            contribution = characterized_inventory[:, activity_index].sum()

            if abs(contribution) > 1e-10:  # Skip negligible contributions
                try:
                    activity = bd.get_activity(activity_id)
                    contributions.append({
                        "activity_key": activity_id,
                        "activity_name": activity.get("name", ""),
                        "database": activity_id[0],
                        "location": activity.get("location", ""),
                        "contribution": float(contribution),
                        "contribution_percent": 0.0  # Will be calculated below
                    })
                except:
                    pass

        # Sort by absolute contribution
        contributions.sort(key=lambda x: abs(x["contribution"]), reverse=True)

        # Calculate percentages relative to total score
        total = lca.score
        if total != 0:
            for contrib in contributions:
                contrib["contribution_percent"] = (contrib["contribution"] / total) * 100

        # Return top N
        return contributions[:top_n]

# Global instance
lca_service = LCACalculationService()
```

#### 2. API Endpoints

**File: `backend/app/api/calculations.py`**

```python
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Tuple, List, Optional
from ..services.lca_service import lca_service

router = APIRouter(prefix="/api/v1/calculations", tags=["calculations"])

class LCARequest(BaseModel):
    activity_database: str
    activity_code: str
    amount: float
    method: List[str]  # Method tuple as list

class MethodResponse(BaseModel):
    name: List[str]
    display_name: str
    unit: str
    description: str

@router.get("/methods", response_model=List[MethodResponse])
async def list_methods():
    """List all available LCIA methods."""
    try:
        methods = lca_service.get_methods()
        return methods
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get methods: {str(e)}")

@router.post("/lca")
async def calculate_lca(request: LCARequest):
    """Perform LCA calculation."""
    try:
        activity_key = (request.activity_database, request.activity_code)
        method_tuple = tuple(request.method)

        result = lca_service.calculate_lca(
            activity_key=activity_key,
            amount=request.amount,
            method=method_tuple
        )

        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LCA calculation failed: {str(e)}")
```

### Frontend Implementation (React/TypeScript)

#### 1. LCA Calculation Modal

**File: `frontend/src/components/LCACalculationModal.tsx`**

```typescript
import { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { api } from '@/services/api'
import type { Activity } from '@/types/api'

interface LCACalculationModalProps {
  activity: Activity
  isOpen: boolean
  onClose: () => void
  onResultsReady: (results: any) => void
}

export function LCACalculationModal({
  activity,
  isOpen,
  onClose,
  onResultsReady
}: LCACalculationModalProps) {
  const [amount, setAmount] = useState<number>(1)
  const [selectedMethod, setSelectedMethod] = useState<string[]>([])
  const [methods, setMethods] = useState<any[]>([])
  const [isCalculating, setIsCalculating] = useState(false)

  // Load methods on mount
  useEffect(() => {
    const loadMethods = async () => {
      const methodsList = await api.getMethods()
      setMethods(methodsList)
      if (methodsList.length > 0) {
        setSelectedMethod(methodsList[0].name)
      }
    }
    loadMethods()
  }, [])

  const handleCalculate = async () => {
    setIsCalculating(true)
    try {
      const results = await api.calculateLCA({
        activity_database: activity.database,
        activity_code: activity.code,
        amount,
        method: selectedMethod
      })
      onResultsReady(results)
      onClose()
    } catch (error) {
      console.error('LCA calculation failed:', error)
      alert('Calculation failed. See console for details.')
    } finally {
      setIsCalculating(false)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Calculate LCA</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">
              Activity
            </label>
            <div className="text-sm text-gray-600">
              {activity.name}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Amount
            </label>
            <Input
              type="number"
              value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value))}
              step="0.01"
            />
            <div className="text-xs text-gray-500 mt-1">
              Unit: {activity.unit}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">
              Impact Method
            </label>
            <Select
              value={selectedMethod.join(' - ')}
              onChange={(value) => setSelectedMethod(value.split(' - '))}
            >
              {methods.map((method) => (
                <option key={method.display_name} value={method.display_name}>
                  {method.display_name} ({method.unit})
                </option>
              ))}
            </Select>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              onClick={handleCalculate}
              disabled={isCalculating || !selectedMethod}
            >
              {isCalculating ? 'Calculating...' : 'Calculate'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
```

#### 2. Results Display Component

**File: `frontend/src/components/LCAResults.tsx`**

```typescript
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

interface LCAResultsProps {
  results: any  // Will be properly typed
}

export function LCAResults({ results }: LCAResultsProps) {
  const { functional_unit, method, results: lcaResults, contributions } = results

  return (
    <div className="space-y-6">
      {/* Total Score Card */}
      <Card>
        <CardHeader>
          <CardTitle>LCA Results</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div>
              <span className="text-sm text-gray-600">Functional Unit:</span>
              <div className="font-medium">
                {functional_unit.amount} {functional_unit.unit} of {functional_unit.activity_name}
              </div>
            </div>

            <div>
              <span className="text-sm text-gray-600">Impact Method:</span>
              <div className="font-medium">{method.display_name}</div>
            </div>

            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <div className="text-sm text-gray-600">Total Impact</div>
              <div className="text-3xl font-bold text-blue-600">
                {lcaResults.total_score.toFixed(4)} {method.unit}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Contributions Table */}
      <Card>
        <CardHeader>
          <CardTitle>Top Contributing Activities</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Activity</TableHead>
                <TableHead>Location</TableHead>
                <TableHead className="text-right">Contribution</TableHead>
                <TableHead className="text-right">%</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contributions.map((contrib: any, index: number) => (
                <TableRow key={index}>
                  <TableCell className="font-medium">
                    {contrib.activity_name}
                  </TableCell>
                  <TableCell>{contrib.location}</TableCell>
                  <TableCell className="text-right">
                    {contrib.contribution.toFixed(4)} {method.unit}
                  </TableCell>
                  <TableCell className="text-right">
                    {contrib.contribution_percent.toFixed(1)}%
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
```

---

## Testing Strategy

### Backend Tests

**File: `backend/tests/integration/test_lca_calculations.py`**

```python
def test_list_methods():
    """Test listing available LCIA methods."""
    response = client.get("/api/v1/calculations/methods")
    assert response.status_code == 200
    methods = response.json()
    assert len(methods) > 0
    assert "name" in methods[0]
    assert "unit" in methods[0]

def test_calculate_lca():
    """Test basic LCA calculation."""
    response = client.post("/api/v1/calculations/lca", json={
        "activity_database": "testdb",
        "activity_code": "electricity_production",
        "amount": 1.0,
        "method": ["IPCC 2021", "climate change", "GWP 100a"]
    })
    assert response.status_code == 200
    result = response.json()
    assert "results" in result
    assert "total_score" in result["results"]
    assert "contributions" in result
```

### Frontend E2E Tests

**File: `frontend/e2e/lca-calculations.spec.ts`**

```typescript
test('should open LCA calculation modal', async ({ page }) => {
  // Navigate to activities and click calculate button
  await page.goto('/databases')
  await page.locator('[data-testid^="database-"]').first().click()
  await page.locator('[data-testid^="activity-row-"]').first()
    .locator('[data-testid="calculate-lca-button"]').click()

  // Verify modal is open
  await expect(page.getByRole('dialog', { name: /calculate lca/i })).toBeVisible()
})

test('should perform LCA calculation and display results', async ({ page }) => {
  // ... setup and open modal ...

  // Fill in calculation details
  await page.getByLabel(/amount/i).fill('1')
  await page.getByLabel(/method/i).selectOption({ index: 0 })

  // Click calculate
  await page.getByRole('button', { name: /calculate/i }).click()

  // Wait for results
  await expect(page.getByText(/total impact/i)).toBeVisible({ timeout: 10000 })
  await expect(page.getByText(/top contributing activities/i)).toBeVisible()
})
```

---

## Timeline Estimate

### Phase 3.1: Basic LCA Calculations
**Duration**: 2-3 weeks
**Effort**: ~80-120 hours

- Backend LCA service: 20-30 hours
- API endpoints: 10-15 hours
- Frontend UI components: 30-40 hours
- Integration and testing: 20-30 hours

### Phase 3.2: Results Visualization
**Duration**: 1-2 weeks
**Effort**: ~40-60 hours

- Charts library integration: 10-15 hours
- Export functionality: 10-15 hours
- Comparison views: 15-20 hours
- Testing: 5-10 hours

### Phase 3.3: Inventory Management
**Duration**: 2-3 weeks
**Effort**: ~80-120 hours

- CRUD API endpoints: 20-30 hours
- Frontend forms and validation: 30-40 hours
- Exchange editing: 20-30 hours
- Testing: 10-20 hours

**Total for Phase 3**: 6-8 weeks, 200-300 hours

---

## Success Criteria

### Phase 3.1 Complete When:
- [ ] Users can list all available LCIA methods
- [ ] Users can select an activity as functional unit
- [ ] Users can perform LCA calculations
- [ ] Total impact score is displayed correctly
- [ ] Top 10 contributing activities are shown
- [ ] All backend tests pass
- [ ] E2E tests verify full calculation workflow

### Phase 3.2 Complete When:
- [ ] Results include bar/pie charts
- [ ] Users can export results to CSV
- [ ] Multiple calculations can be compared
- [ ] Charts are interactive and responsive

### Phase 3.3 Complete When:
- [ ] Users can create new activities
- [ ] Users can edit activity metadata
- [ ] Users can add/edit/delete exchanges
- [ ] Changes are persisted to Brightway database
- [ ] Proper validation prevents invalid data

---

## Risks and Mitigation

### Risk 1: LCA Calculations are Slow
**Mitigation**:
- Implement loading indicators
- Consider caching common calculations
- Add background task queue for large calculations

### Risk 2: Complex Brightway API
**Mitigation**:
- Start with simple use cases
- Thorough testing with real data
- Consult Brightway documentation and community

### Risk 3: UI Complexity
**Mitigation**:
- Start with minimal viable UI
- Iterate based on user feedback
- Use existing component libraries (shadcn/ui)

---

## Conclusion

The current Web Activity Browser successfully implements **data browsing** (Phase 1 + 1.5), but to become a complete LCA tool, it needs **LCA calculation capabilities** (Phase 3).

**Immediate Next Steps:**
1. Implement backend LCA service (`lca_service.py`)
2. Add API endpoints for methods and calculations
3. Create frontend LCA calculation modal
4. Display results with contribution analysis
5. Test with real Brightway data

**User Value:**
After Phase 3.1, users will be able to:
- Browse their data (already works ✅)
- **Perform LCA calculations** (NEW ✨)
- **View environmental impacts** (NEW ✨)
- **Identify hotspots** (NEW ✨)

This transforms the tool from a "data viewer" into a "complete LCA application".

---

**Ready to implement? Let's start with Phase 3.1! 🚀**
