# Web Activity Browser - Development Rules & Testing Guidelines

## Overview
This document defines coding standards, development practices, and testing guidelines for the Web Activity Browser project. All developers must follow these rules to ensure code quality, maintainability, and proper functionality validation.

## Development Rules

### Code Quality Standards

#### Backend (Python/FastAPI)
- **Type Hints**: All functions must include type hints for parameters and return values
- **Pydantic Models**: Use Pydantic models for all API request/response data
- **Error Handling**: Wrap all brightway operations in try-catch blocks with proper error responses
- **Async/Await**: Use async/await for all database and I/O operations
- **Documentation**: Include docstrings for all public functions and classes

```python
# Example: Good function signature
async def get_activities(
    database_name: str,
    offset: int = 0,
    limit: int = 100
) -> List[ActivityBasic]:
    """Get paginated list of activities from database."""
    try:
        # Implementation
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

#### Frontend (React/TypeScript)
- **TypeScript**: All components must be properly typed, no `any` types allowed
- **Component Props**: Use interfaces for all component props
- **State Management**: Use Zustand stores for global state, local state for component-specific data
- **Error Boundaries**: Implement error boundaries for all major component trees
- **Accessibility**: All interactive elements must have proper ARIA labels and keyboard navigation

```typescript
// Example: Proper component typing
interface ActivityTableProps {
  activities: Activity[]
  onActivitySelect: (activity: Activity) => void
  loading: boolean
}

export const ActivityTable: React.FC<ActivityTableProps> = ({
  activities,
  onActivitySelect,
  loading
}) => {
  // Implementation
}
```

### API Design Rules

#### RESTful Conventions
- Use standard HTTP methods: GET, POST, PUT, DELETE
- Use plural nouns for collections: `/api/projects`, `/api/activities`
- Use nested routes for relationships: `/api/databases/{name}/activities`
- Return consistent error response format:
```json
{
  "error": "Database not found",
  "code": "DATABASE_NOT_FOUND",
  "details": {}
}
```

#### Response Formats
- Always return JSON responses
- Use camelCase for JSON field names (frontend) and snake_case for Python
- Include metadata for paginated responses:
```json
{
  "data": [...],
  "pagination": {
    "offset": 0,
    "limit": 100,
    "total": 1500
  }
}
```

## Testing Guidelines

### Playwright E2E Testing Rules

#### Test Structure
All E2E tests must follow this structure:

```typescript
import { test, expect } from '@playwright/test';

test.describe('Feature Name', () => {
  test.beforeEach(async ({ page }) => {
    // Setup common state
    await page.goto('/');
  });

  test('should perform specific user action', async ({ page }) => {
    // Arrange
    // Act
    // Assert
  });
});
```

#### Locator Strategy
1. **Priority Order for Element Selection:**
   - `data-testid` attributes (preferred)
   - Semantic roles (`getByRole`)
   - Text content (`getByText`)
   - Labels (`getByLabel`)
   - Avoid CSS selectors or XPath

```typescript
// Good: Use data-testid
await page.getByTestId('projects-table').click();

// Good: Use semantic roles
await page.getByRole('button', { name: 'Switch Project' }).click();

// Avoid: CSS selectors
await page.locator('.project-card:first-child').click(); // BAD
```

2. **Data Test ID Naming Convention:**
   - Use kebab-case: `data-testid="projects-table"`
   - Be descriptive: `data-testid="activity-detail-exchanges-tab"`
   - Include context: `data-testid="database-import-progress-dialog"`

#### Core Test Scenarios

##### 1. Project Management Tests
```typescript
test.describe('Project Management', () => {
  test('should display all available projects', async ({ page }) => {
    await page.goto('/projects');

    // Verify projects table is visible
    await expect(page.getByTestId('projects-table')).toBeVisible();

    // Verify at least one project exists
    await expect(page.getByTestId('project-row')).toHaveCount({ min: 1 });

    // Verify project names are displayed
    await expect(page.getByTestId('project-name')).toBeVisible();
  });

  test('should switch between projects', async ({ page }) => {
    await page.goto('/projects');

    // Get current project name
    const firstProject = page.getByTestId('project-row').first();
    const projectName = await firstProject.getByTestId('project-name').textContent();

    // Click switch button
    await firstProject.getByTestId('switch-project-button').click();

    // Verify project switched
    await expect(page.getByTestId('current-project-indicator')).toHaveText(projectName);

    // Verify notification appears
    await expect(page.getByTestId('success-notification')).toContainText('Project switched');
  });
});
```

##### 2. Database Browsing Tests
```typescript
test.describe('Database Browsing', () => {
  test('should display databases for current project', async ({ page }) => {
    await page.goto('/databases');

    // Verify databases table loads
    await expect(page.getByTestId('databases-table')).toBeVisible();

    // Verify loading state completes
    await expect(page.getByTestId('databases-loading')).toBeHidden({ timeout: 10000 });

    // Verify database information is displayed
    await expect(page.getByTestId('database-name')).toBeVisible();
    await expect(page.getByTestId('database-activity-count')).toBeVisible();
  });

  test('should navigate to database activities', async ({ page }) => {
    await page.goto('/databases');

    // Click on first database
    const firstDatabase = page.getByTestId('database-row').first();
    await firstDatabase.getByTestId('view-activities-button').click();

    // Verify navigation to activities page
    await expect(page).toHaveURL(/.*\/activities/);
    await expect(page.getByTestId('activities-table')).toBeVisible();
  });
});
```

##### 3. Activities Browsing Tests
```typescript
test.describe('Activities Browsing', () => {
  test('should display activities list with search', async ({ page }) => {
    await page.goto('/activities');

    // Verify activities table loads
    await expect(page.getByTestId('activities-table')).toBeVisible();

    // Verify search functionality
    await page.getByTestId('activities-search-input').fill('electricity');

    // Verify filtered results
    await expect(page.getByTestId('activity-row')).toHaveCount({ min: 1 });

    // Verify all visible activities contain search term
    const activityNames = await page.getByTestId('activity-name').allTextContents();
    for (const name of activityNames) {
      expect(name.toLowerCase()).toContain('electricity');
    }
  });

  test('should display activity details', async ({ page }) => {
    await page.goto('/activities');

    // Click on first activity
    const firstActivity = page.getByTestId('activity-row').first();
    await firstActivity.getByTestId('view-activity-button').click();

    // Verify activity detail page loads
    await expect(page.getByTestId('activity-detail-panel')).toBeVisible();

    // Verify activity information is displayed
    await expect(page.getByTestId('activity-name')).toBeVisible();
    await expect(page.getByTestId('activity-unit')).toBeVisible();

    // Verify exchanges tabs are present
    await expect(page.getByTestId('exchanges-tabs')).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Products' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Technosphere' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Biosphere' })).toBeVisible();
  });
});
```

#### Error Handling Tests
```typescript
test.describe('Error Handling', () => {
  test('should handle API errors gracefully', async ({ page }) => {
    // Mock API error response
    await page.route('**/api/projects', (route) => {
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          error: 'Internal server error',
          code: 'INTERNAL_ERROR'
        }),
      });
    });

    await page.goto('/projects');

    // Verify error message is displayed
    await expect(page.getByTestId('error-message')).toBeVisible();
    await expect(page.getByTestId('error-message')).toContainText('Failed to load projects');

    // Verify retry button is available
    await expect(page.getByTestId('retry-button')).toBeVisible();
  });
});
```

#### Performance Tests
```typescript
test.describe('Performance', () => {
  test('should load large activities list efficiently', async ({ page }) => {
    await page.goto('/activities');

    // Measure page load time
    const startTime = Date.now();
    await expect(page.getByTestId('activities-table')).toBeVisible();
    const loadTime = Date.now() - startTime;

    // Verify page loads within acceptable time (< 3 seconds)
    expect(loadTime).toBeLessThan(3000);

    // Verify pagination controls are present for large datasets
    const activityCount = await page.getByTestId('activity-row').count();
    if (activityCount >= 100) {
      await expect(page.getByTestId('pagination-controls')).toBeVisible();
    }
  });
});
```

### Visual Testing Rules

#### Screenshot Tests
- Take screenshots of key pages for visual regression
- Use consistent viewport size (1280x720)
- Include both light and dark mode (if applicable)

```typescript
test('should match visual snapshot', async ({ page }) => {
  await page.goto('/activities');
  await page.getByTestId('activities-table').waitFor();

  await expect(page).toHaveScreenshot('activities-page.png');
});
```

### Test Data Management

#### Test Database
- Use a dedicated test brightway project
- Include sample databases with known data
- Reset test data between test runs

```typescript
test.beforeEach(async ({ page }) => {
  // Switch to test project
  await page.goto('/projects');
  await page.getByTestId('project-row').filter({ hasText: 'test_project' })
    .getByTestId('switch-project-button').click();
});
```

### Continuous Integration Rules

#### Test Execution
- All E2E tests must pass before merging PRs
- Visual tests must pass or require explicit approval for changes
- Performance tests must not regress by >10%

#### Test Reporting
- Generate HTML test reports for failed runs
- Include screenshots of failures
- Track test execution time trends

## Running Tests

### Local Development
```bash
# Install dependencies
cd frontend
npm install

# Run E2E tests
npx playwright test

# Run tests in headed mode (with browser UI)
npx playwright test --headed

# Run specific test file
npx playwright test tests/e2e/projects.spec.ts

# Debug tests
npx playwright test --debug
```

### Test Configuration
- Tests run against `http://localhost:3000` by default
- Backend must be running on `http://localhost:8000`
- Use `PLAYWRIGHT_BASE_URL` environment variable to override

## Checklist for New Features

Before implementing any new feature:

### Backend Checklist
- [ ] API endpoints follow RESTful conventions
- [ ] All functions have proper type hints
- [ ] Error handling is implemented for brightway operations
- [ ] API documentation is updated (OpenAPI/Swagger)
- [ ] Input validation using Pydantic models

### Frontend Checklist
- [ ] Components are properly typed with TypeScript
- [ ] All interactive elements have data-testid attributes
- [ ] Error states are handled and displayed to users
- [ ] Loading states are implemented for async operations
- [ ] Responsive design works on mobile and desktop

### Testing Checklist
- [ ] E2E test covers main user flow
- [ ] Error scenarios are tested
- [ ] Loading states are verified
- [ ] Visual regression test is added (if UI changes)
- [ ] Performance impact is measured

### Documentation Checklist
- [ ] API endpoints are documented
- [ ] Component props are documented
- [ ] Testing approach is documented
- [ ] Any brightway-specific behavior is explained