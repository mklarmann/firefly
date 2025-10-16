/**
 * Utilities for persisting database selection in localStorage
 * Stores the last selected database per project
 */

const STORAGE_KEY_PREFIX = "lastSelectedDatabase";

/**
 * Get the storage key for a specific project
 */
function getStorageKey(projectName: string): string {
  return `${STORAGE_KEY_PREFIX}:${projectName}`;
}

/**
 * Save the last selected database for the current project
 */
export function saveLastSelectedDatabase(
  projectName: string,
  databaseName: string
): void {
  try {
    localStorage.setItem(getStorageKey(projectName), databaseName);
  } catch (error) {
    console.error("Failed to save database selection to localStorage:", error);
  }
}

/**
 * Get the last selected database for the current project
 */
export function getLastSelectedDatabase(projectName: string): string | null {
  try {
    return localStorage.getItem(getStorageKey(projectName));
  } catch (error) {
    console.error(
      "Failed to retrieve database selection from localStorage:",
      error
    );
    return null;
  }
}

/**
 * Clear the saved database selection for a project
 */
export function clearLastSelectedDatabase(projectName: string): void {
  try {
    localStorage.removeItem(getStorageKey(projectName));
  } catch (error) {
    console.error(
      "Failed to clear database selection from localStorage:",
      error
    );
  }
}
