# E2E Tests

This directory contains end-to-end tests for the Web Activity Browser using Playwright.

## Test Coverage

The test suite includes 18 comprehensive tests covering:

### Core Functionality
- **Project Management**
  - Display projects with current project indicator
  - Switch between projects
  - Verify project state persistence

- **Database Selection**
  - Display available databases
  - Select database and load activities
  - Maintain state between database switches

- **Activities List**
  - Display activities in a table format
  - Show activity metadata (name, location, unit)
  - Pagination with navigation controls (First/Previous/Next/Last)
  - Page indicator showing current page and total pages

- **Search Functionality**
  - Fuzzy search with Fuse.js
  - Partial matching and typo tolerance
  - Real-time filtering
  - Search clearing

- **Activity Details**
  - Open activity detail modal on click
  - Display activity information
  - Show exchanges grouped by type (Production, Technosphere, Biosphere)
  - Color-coded exchange display
  - Close modal functionality

### Quality Attributes
- Loading state handling
- Error handling
- Responsive design testing
- State management verification

## Prerequisites

Before running the tests, ensure you have:

1. **Backend running**: The backend server must be running on `http://localhost:8000`
   ```bash
   cd backend
   source venv/bin/activate
   python app/main.py
   ```

2. **Test data**: Create a test project with sample data
   ```bash
   cd backend
   python tests/fixtures/create_test_project.py
   ```

3. **Dependencies installed**: Install Playwright and browsers
   ```bash
   cd frontend
   npm install
   npx playwright install
   ```

## Running Tests

### Headless Mode (CI/CD)
Run tests in headless mode (no browser UI):
```bash
npm run test:e2e
```

### Interactive UI Mode
Run tests with Playwright's interactive UI for debugging:
```bash
npm run test:e2e:ui
```

### Headed Mode
Run tests with visible browser windows:
```bash
npm run test:e2e:headed
```

### View Last Test Report
View the HTML report from the last test run:
```bash
npm run test:e2e:report
```

## Configuration

The test configuration is defined in `playwright.config.ts`:

- **Base URL**: `http://localhost:5174`
- **Browsers**: Chromium (default), Firefox and Webkit available
- **Parallel execution**: Enabled for faster test runs
- **Retries**: 2 retries on CI, 0 locally
- **Screenshots**: Captured on test failure
- **Traces**: Captured on first retry

## Test Structure

Each test follows this pattern:

1. **Setup**: Navigate to the application and wait for initial load
2. **Action**: Perform user interactions (click, type, etc.)
3. **Assertion**: Verify expected outcomes using Playwright's expect API

Example:
```typescript
test('should select a database and display activities', async ({ page }) => {
  // Wait for databases to load
  await page.waitForSelector('[data-testid^="database-"]');

  // Click on the first database
  await page.locator('[data-testid^="database-"]').first().click();

  // Wait for activities to load
  await page.waitForSelector('[data-testid="activities-table"]');

  // Verify activities are displayed
  const activityRows = await page.locator('[data-testid^="activity-row-"]').count();
  expect(activityRows).toBeGreaterThan(0);
});
```

## Data Test IDs

The application uses `data-testid` attributes for stable element selection:

- `project-{name}`: Individual project cards
- `database-{name}`: Individual database cards
- `activities-table`: Activities table container
- `activity-row-{code}`: Individual activity rows
- `activity-search`: Search input field
- `activity-modal`: Activity detail modal
- `activity-modal-close`: Modal close button

## Writing New Tests

When adding new tests:

1. Place test files in the `e2e/` directory with `.spec.ts` extension
2. Use descriptive test names that explain the expected behavior
3. Use data-testid attributes for element selection (preferred over class names)
4. Add appropriate waits for dynamic content
5. Group related tests using `test.describe()`
6. Use `test.skip()` for tests that depend on specific conditions

Example structure:
```typescript
test.describe('Feature Name', () => {
  test.beforeEach(async ({ page }) => {
    // Common setup for all tests in this group
  });

  test('should do something', async ({ page }) => {
    // Test implementation
  });

  test('should handle edge case', async ({ page }) => {
    // Edge case test
  });
});
```

## Debugging Tests

### Using Playwright Inspector
Run tests in debug mode with step-by-step execution:
```bash
npx playwright test --debug
```

### Using Console Logs
View browser console output:
```bash
npx playwright test --headed --debug
```

### Taking Screenshots
Screenshots are automatically captured on failure. You can also manually capture:
```typescript
await page.screenshot({ path: 'screenshot.png' });
```

## CI/CD Integration

The tests are configured to run in CI environments with:
- Headless mode enabled
- 2 automatic retries on failure
- HTML report generation
- Screenshots and traces on failure

Set `CI=true` environment variable to enable CI mode.

## Troubleshooting

### Tests timeout
- Increase timeout in `playwright.config.ts`
- Check that backend is running and accessible
- Verify network connectivity

### Elements not found
- Check that data-testid attributes exist in the DOM
- Use `page.pause()` to inspect page state
- Verify element visibility with browser DevTools

### Flaky tests
- Add proper waits for async operations
- Use `waitForLoadState('networkidle')` for dynamic content
- Avoid hardcoded timeouts, use `waitForSelector` instead

## Resources

- [Playwright Documentation](https://playwright.dev/)
- [Playwright Best Practices](https://playwright.dev/docs/best-practices)
- [Test Generators](https://playwright.dev/docs/codegen)
