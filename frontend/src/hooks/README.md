# Custom Hooks

## `useActivitySearch`

A reusable hook for fuzzy searching activities using Fuse.js. This hook manages search state and returns filtered results based on the search query.

### Usage

```typescript
import { useActivitySearch } from '@/hooks/useActivitySearch'
import { useState } from 'react'
import type { Activity } from '@/types/api'

function MyComponent() {
  const [allActivities, setAllActivities] = useState<Activity[]>([])

  // Use the hook
  const {
    searchQuery,
    setSearchQuery,
    filteredActivities,
    totalActivities,
    isSearching,
  } = useActivitySearch({
    activities: allActivities,
    threshold: 0.3, // Optional: fuzzy matching threshold (default: 0.3)
  })

  return (
    <div>
      <input
        type="text"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Search activities..."
      />
      <p>
        {isSearching
          ? `Found ${filteredActivities.length} of ${totalActivities}`
          : `${totalActivities} total`}
      </p>
      {filteredActivities.map((activity) => (
        <div key={activity.code}>{activity.name}</div>
      ))}
    </div>
  )
}
```

### Options

- `activities` (required): Array of activities to search
- `threshold` (optional): Fuse.js threshold for fuzzy matching (0.0 = exact, 1.0 = match anything). Default: 0.3
- `minMatchCharLength` (optional): Minimum character length for matching. Default: 2
- `distance` (optional): Distance value for matching. Default: 100
- `ignoreLocation` (optional): Whether to ignore location in search. Default: true

### Return Value

- `searchQuery`: Current search query string
- `setSearchQuery`: Function to update search query
- `filteredActivities`: Activities filtered by search query
- `totalActivities`: Total number of activities
- `isSearching`: Boolean indicating if a search is active

### Examples

#### Basic Usage

```typescript
const { searchQuery, setSearchQuery, filteredActivities } = useActivitySearch({
  activities: myActivities,
})
```

#### Custom Threshold

```typescript
// More strict matching (closer to exact match)
const search = useActivitySearch({
  activities: myActivities,
  threshold: 0.2,
})

// More loose matching (allows more typos)
const search = useActivitySearch({
  activities: myActivities,
  threshold: 0.5,
})
```

#### With Pagination

```typescript
function ActivityList() {
  const [allActivities, setAllActivities] = useState<Activity[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 50

  const { filteredActivities, searchQuery, setSearchQuery } = useActivitySearch({
    activities: allActivities,
  })

  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedActivities = filteredActivities.slice(
    startIndex,
    startIndex + itemsPerPage
  )

  return (
    <div>
      <input
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />
      {paginatedActivities.map((activity) => (
        <div key={activity.code}>{activity.name}</div>
      ))}
    </div>
  )
}
```

## Related Components

See [`ActivitySearchInput`](../components/ActivitySearchInput.tsx) for a pre-built UI component that uses this hook.
