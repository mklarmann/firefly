import { test, expect } from '@playwright/test';

/**
 * E2E tests for the Web Activity Browser
 *
 * These tests verify the complete user journey through the application:
 * 1. Project browsing and switching
 * 2. Database selection
 * 3. Activities list with pagination
 * 4. Fuzzy search functionality
 * 5. Activity detail modal
 */

test.describe('Web Activity Browser', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the application
    await page.goto('/');

    // Wait for the app to load
    await page.waitForLoadState('networkidle');
  });

  test('should display projects section', async ({ page }) => {
    // Check that the projects section is visible
    await expect(page.getByRole('heading', { name: /projects/i })).toBeVisible();

    // Wait for projects to load
    await page.waitForSelector('[data-testid^="project-"]', { timeout: 10000 });

    // Verify at least one project is displayed
    const projects = await page.locator('[data-testid^="project-"]').count();
    expect(projects).toBeGreaterThan(0);
  });

  test('should display current project indicator', async ({ page }) => {
    // Wait for projects to load
    await page.waitForSelector('[data-testid^="project-"]', { timeout: 10000 });

    // Find the current project (should have "Current" label)
    const currentProject = page.locator('[data-testid^="project-"]').filter({ hasText: 'Current' });
    await expect(currentProject).toBeVisible();

    // Current project button should be disabled
    const currentButton = currentProject.locator('button');
    await expect(currentButton).toBeDisabled();
  });

  test('should switch projects', async ({ page }) => {
    // Wait for projects to load
    await page.waitForSelector('[data-testid^="project-"]', { timeout: 10000 });

    // Get all projects
    const projects = page.locator('[data-testid^="project-"]');
    const projectCount = await projects.count();

    if (projectCount < 2) {
      test.skip('Need at least 2 projects for this test');
    }

    // Find a non-current project (has "Click to switch" text)
    const nonCurrentProject = projects.filter({ hasText: 'Click to switch' }).first();
    const projectName = await nonCurrentProject.locator('h3').textContent();

    // Click to switch project
    await nonCurrentProject.locator('button').click();

    // Wait for the switch to complete
    await page.waitForTimeout(1000);

    // Verify the project is now current
    const newCurrentProject = page.locator('[data-testid^="project-"]').filter({ hasText: projectName || '' });
    await expect(newCurrentProject.locator('button')).toBeDisabled();
    await expect(newCurrentProject.getByText('Current')).toBeVisible();
  });

  test('should display databases section', async ({ page }) => {
    // Check that the databases section is visible
    await expect(page.getByRole('heading', { name: /databases/i })).toBeVisible();

    // Wait for databases to load
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });

    // Verify at least one database is displayed
    const databases = await page.locator('[data-testid^="database-"]').count();
    expect(databases).toBeGreaterThan(0);
  });

  test('should select a database and display activities', async ({ page }) => {
    // Wait for databases to load
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });

    // Click on the first database
    const firstDatabase = page.locator('[data-testid^="database-"]').first();
    const databaseName = await firstDatabase.locator('h3').textContent();
    await firstDatabase.click();

    // Wait for activities to load
    await page.waitForSelector('[data-testid="activities-table"]', { timeout: 10000 });

    // Verify the activities section heading shows the selected database
    const activitiesHeading = page.getByRole('heading', { name: /activities/i });
    await expect(activitiesHeading).toContainText(databaseName || '');

    // Verify activities are displayed
    const activityRows = await page.locator('[data-testid^="activity-row-"]').count();
    expect(activityRows).toBeGreaterThan(0);
  });

  test('should display activity information in table', async ({ page }) => {
    // Wait for databases and select the first one
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });
    await page.locator('[data-testid^="database-"]').first().click();

    // Wait for activities to load
    await page.waitForSelector('[data-testid^="activity-row-"]', { timeout: 10000 });

    // Check the first activity row
    const firstActivity = page.locator('[data-testid^="activity-row-"]').first();

    // Verify it displays name, location, and unit
    await expect(firstActivity).toBeVisible();

    // Get the table headers to verify columns
    const headers = page.locator('[data-testid="activities-table"] thead th');
    await expect(headers).toContainText(['Name', 'Location', 'Unit']);
  });

  test('should search activities with fuzzy matching', async ({ page }) => {
    // Wait for databases and select the first one
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });
    await page.locator('[data-testid^="database-"]').first().click();

    // Wait for activities to load
    await page.waitForSelector('[data-testid^="activity-row-"]', { timeout: 10000 });

    // Get the initial count of activities
    const initialCount = await page.locator('[data-testid^="activity-row-"]').count();
    expect(initialCount).toBeGreaterThan(0);

    // Get the first activity name
    const firstActivityName = await page.locator('[data-testid^="activity-row-"]').first().locator('td').first().textContent();

    if (!firstActivityName) {
      test.skip('No activity name found');
    }

    // Search for a partial match (first few characters)
    const searchTerm = firstActivityName.substring(0, Math.min(5, firstActivityName.length));
    const searchInput = page.locator('[data-testid="activity-search"]');
    await searchInput.fill(searchTerm);

    // Wait for search to complete
    await page.waitForTimeout(500);

    // Verify filtered results are shown
    const filteredCount = await page.locator('[data-testid^="activity-row-"]').count();
    expect(filteredCount).toBeGreaterThan(0);
    expect(filteredCount).toBeLessThanOrEqual(initialCount);

    // Verify the first result contains the search term (fuzzy match)
    const firstResult = page.locator('[data-testid^="activity-row-"]').first();
    const resultText = await firstResult.textContent();
    expect(resultText?.toLowerCase()).toContain(searchTerm.toLowerCase());
  });

  test('should clear search and show all activities', async ({ page }) => {
    // Wait for databases and select the first one
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });
    await page.locator('[data-testid^="database-"]').first().click();

    // Wait for activities to load
    await page.waitForSelector('[data-testid^="activity-row-"]', { timeout: 10000 });
    const initialCount = await page.locator('[data-testid^="activity-row-"]').count();

    // Perform a search
    const searchInput = page.locator('[data-testid="activity-search"]');
    await searchInput.fill('test');
    await page.waitForTimeout(500);

    // Clear the search
    await searchInput.clear();
    await page.waitForTimeout(500);

    // Verify all activities are shown again
    const finalCount = await page.locator('[data-testid^="activity-row-"]').count();
    expect(finalCount).toBe(initialCount);
  });

  test('should display pagination controls when there are many activities', async ({ page }) => {
    // Wait for databases and select the first one
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });
    await page.locator('[data-testid^="database-"]').first().click();

    // Wait for activities to load
    await page.waitForSelector('[data-testid="activities-table"]', { timeout: 10000 });

    // Check if pagination controls exist
    const paginationInfo = page.locator('text=/Showing \\d+ to \\d+ of \\d+ activities/');

    // If there are more than 50 activities, pagination should be visible
    const activityCount = await page.locator('[data-testid^="activity-row-"]').count();
    if (activityCount >= 50) {
      await expect(paginationInfo).toBeVisible();

      // Check for navigation buttons
      await expect(page.getByRole('button', { name: 'First' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Previous' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Last' })).toBeVisible();
    }
  });

  test('should navigate through pages', async ({ page }) => {
    // Wait for databases and select the first one
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });
    await page.locator('[data-testid^="database-"]').first().click();

    // Wait for activities to load
    await page.waitForSelector('[data-testid="activities-table"]', { timeout: 10000 });

    // Check if there are multiple pages
    const paginationInfo = page.locator('text=/Page \\d+ of \\d+/');
    const pageInfoText = await paginationInfo.textContent().catch(() => null);

    if (!pageInfoText) {
      test.skip('Not enough activities for pagination');
    }

    // Extract total pages
    const match = pageInfoText?.match(/Page \d+ of (\d+)/);
    const totalPages = match ? parseInt(match[1]) : 1;

    if (totalPages < 2) {
      test.skip('Not enough pages to test navigation');
    }

    // Click "Next" button
    const nextButton = page.getByRole('button', { name: 'Next' });
    await nextButton.click();
    await page.waitForTimeout(500);

    // Verify we're on page 2
    await expect(paginationInfo).toContainText('Page 2 of');

    // Click "Previous" button
    const prevButton = page.getByRole('button', { name: 'Previous' });
    await prevButton.click();
    await page.waitForTimeout(500);

    // Verify we're back on page 1
    await expect(paginationInfo).toContainText('Page 1 of');
  });

  test('should open activity detail modal on click', async ({ page }) => {
    // Wait for databases and select the first one
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });
    await page.locator('[data-testid^="database-"]').first().click();

    // Wait for activities to load
    await page.waitForSelector('[data-testid^="activity-row-"]', { timeout: 10000 });

    // Click on the first activity
    const firstActivity = page.locator('[data-testid^="activity-row-"]').first();
    await firstActivity.click();

    // Wait for modal to appear
    await page.waitForSelector('[data-testid="activity-modal"]', { timeout: 5000 });

    // Verify modal is visible
    const modal = page.locator('[data-testid="activity-modal"]');
    await expect(modal).toBeVisible();

    // Verify modal contains activity information
    await expect(modal).toContainText(/Name|Code|Location|Unit/);
  });

  test('should display exchanges in activity detail modal', async ({ page }) => {
    // Wait for databases and select the first one
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });
    await page.locator('[data-testid^="database-"]').first().click();

    // Wait for activities to load
    await page.waitForSelector('[data-testid^="activity-row-"]', { timeout: 10000 });

    // Click on the first activity
    await page.locator('[data-testid^="activity-row-"]').first().click();

    // Wait for modal to appear
    await page.waitForSelector('[data-testid="activity-modal"]', { timeout: 5000 });

    // Check for exchanges section
    const modal = page.locator('[data-testid="activity-modal"]');
    const exchangesHeading = modal.getByRole('heading', { name: /exchanges/i });
    await expect(exchangesHeading).toBeVisible();

    // Check for exchange type labels (Production, Technosphere, Biosphere)
    const hasExchanges = await modal.locator('text=/Production|Technosphere|Biosphere/').count();
    expect(hasExchanges).toBeGreaterThan(0);
  });

  test('should close activity detail modal', async ({ page }) => {
    // Wait for databases and select the first one
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });
    await page.locator('[data-testid^="database-"]').first().click();

    // Wait for activities to load
    await page.waitForSelector('[data-testid^="activity-row-"]', { timeout: 10000 });

    // Click on the first activity to open modal
    await page.locator('[data-testid^="activity-row-"]').first().click();

    // Wait for modal to appear
    await page.waitForSelector('[data-testid="activity-modal"]', { timeout: 5000 });

    // Click the close button
    const closeButton = page.locator('[data-testid="activity-modal-close"]');
    await closeButton.click();

    // Verify modal is closed
    const modal = page.locator('[data-testid="activity-modal"]');
    await expect(modal).not.toBeVisible();
  });

  test('should maintain state when switching between databases', async ({ page }) => {
    // Wait for databases to load
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });

    const databases = await page.locator('[data-testid^="database-"]').count();

    if (databases < 2) {
      test.skip('Need at least 2 databases for this test');
    }

    // Select first database
    await page.locator('[data-testid^="database-"]').first().click();
    await page.waitForSelector('[data-testid^="activity-row-"]', { timeout: 10000 });

    // Select second database
    await page.locator('[data-testid^="database-"]').nth(1).click();
    await page.waitForTimeout(1000);

    // Verify new activities are loaded
    const activityCount = await page.locator('[data-testid^="activity-row-"]').count();
    expect(activityCount).toBeGreaterThan(0);

    // Verify search is cleared
    const searchInput = page.locator('[data-testid="activity-search"]');
    await expect(searchInput).toHaveValue('');
  });

  test('should handle loading states gracefully', async ({ page }) => {
    // Check for loading indicators
    await page.goto('/');

    // The app should handle loading states without errors
    // We don't assert on specific loading text, just that the page loads successfully
    await page.waitForSelector('[data-testid^="project-"]', { timeout: 10000 });

    // Verify no error messages are displayed
    const errorMessage = page.locator('text=/error|failed/i');
    const errorCount = await errorMessage.count();
    expect(errorCount).toBe(0);
  });

  test('should display correct metadata in activity rows', async ({ page }) => {
    // Wait for databases and select the first one
    await page.waitForSelector('[data-testid^="database-"]', { timeout: 10000 });
    await page.locator('[data-testid^="database-"]').first().click();

    // Wait for activities to load
    await page.waitForSelector('[data-testid^="activity-row-"]', { timeout: 10000 });

    // Get the first activity row
    const firstActivity = page.locator('[data-testid^="activity-row-"]').first();
    const cells = firstActivity.locator('td');

    // Verify we have at least 3 cells (name, location, unit)
    const cellCount = await cells.count();
    expect(cellCount).toBeGreaterThanOrEqual(3);

    // Verify each cell has content
    for (let i = 0; i < Math.min(3, cellCount); i++) {
      const cellText = await cells.nth(i).textContent();
      expect(cellText).toBeTruthy();
    }
  });

  test('should be responsive to window resize', async ({ page }) => {
    // Set desktop viewport
    await page.setViewportSize({ width: 1920, height: 1080 });

    // Wait for content to load
    await page.waitForSelector('[data-testid^="project-"]', { timeout: 10000 });

    // Verify content is visible
    await expect(page.getByRole('heading', { name: /projects/i })).toBeVisible();

    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    // Content should still be visible (may be stacked)
    await expect(page.getByRole('heading', { name: /projects/i })).toBeVisible();
  });
});
