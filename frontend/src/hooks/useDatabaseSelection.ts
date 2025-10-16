/**
 * Custom hook for managing database selection with localStorage persistence
 * Automatically preselects the last selected database when available
 */
import { useState, useEffect, useCallback } from "react";
import { useAppStore } from "@/stores/appStore";
import {
  getLastSelectedDatabase,
  saveLastSelectedDatabase,
} from "@/utils/databaseStorage";

interface UseDatabaseSelectionOptions {
  /**
   * Initial database name to select (overrides localStorage)
   */
  initialDatabase?: string;
  /**
   * Whether to auto-load from localStorage (default: true)
   */
  autoLoad?: boolean;
}

export function useDatabaseSelection(options: UseDatabaseSelectionOptions = {}) {
  const { initialDatabase, autoLoad = true } = options;
  const { currentProject, databases } = useAppStore();
  const [selectedDatabase, setSelectedDatabase] = useState<string>("");

  // Auto-load from localStorage when databases change
  useEffect(() => {
    if (!currentProject || databases.length === 0 || !autoLoad) {
      return;
    }

    // If there's an initial database specified, use it
    if (initialDatabase) {
      const dbExists = databases.some((db) => db.name === initialDatabase);
      if (dbExists) {
        setSelectedDatabase(initialDatabase);
        return;
      }
    }

    // Try to load from localStorage
    const savedDatabase = getLastSelectedDatabase(currentProject.name);
    if (savedDatabase) {
      // Check if the saved database still exists in the current project
      const dbExists = databases.some((db) => db.name === savedDatabase);
      if (dbExists) {
        setSelectedDatabase(savedDatabase);
        return;
      }
    }

    // If no saved database or it doesn't exist, clear the selection
    // (Don't auto-select the first database - let user choose)
  }, [currentProject, databases, autoLoad, initialDatabase]);

  // Save to localStorage when selection changes
  const handleDatabaseChange = useCallback(
    (databaseName: string) => {
      setSelectedDatabase(databaseName);
      if (currentProject && databaseName) {
        saveLastSelectedDatabase(currentProject.name, databaseName);
      }
    },
    [currentProject]
  );

  return {
    selectedDatabase,
    setSelectedDatabase: handleDatabaseChange,
  };
}
