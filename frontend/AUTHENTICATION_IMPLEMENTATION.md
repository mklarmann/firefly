# Frontend Authentication Implementation

**Date:** 2025-10-14
**Status:** ✅ COMPLETE

---

## Summary

Frontend authentication has been successfully implemented with conditional login based on deployment mode (single-user vs multi-user).

**Key Feature:** In local/bundled mode, authentication is automatically skipped. In multi-user mode, users must log in with JWT tokens.

---

## What Was Implemented

### 1. Authentication Store (Zustand) ✅

**File:** `frontend/src/stores/authStore.ts`

**Features:**
- JWT token storage with localStorage persistence
- User state management (user_id, username)
- Login/logout operations
- Loading and error state handling
- Automatic token persistence across page reloads

**Key Functions:**
```typescript
login(username, password): Promise<void>
logout(): void
setUser(user): void
setToken(token): void
```

**State:**
- `user`: Current user object or null
- `token`: JWT access token or null
- `isAuthenticated`: Boolean flag
- `isLoading`: Loading state during login
- `error`: Error message from login failures

### 2. Authentication Service ✅

**File:** `frontend/src/services/authService.ts`

**API Endpoints:**
- `POST /api/v1/auth/login` - Login with username/password
- `POST /api/v1/auth/register` - Register new user (future use)

**Returns:** JWT access token, user_id, username

### 3. Login Form Component ✅

**File:** `frontend/src/components/login-form.tsx`

**Features:**
- shadcn/ui components (Card, Input, Button, Label)
- Form validation
- Error display
- Loading states
- Data attributes for E2E testing:
  - `data-testid="login-username-input"`
  - `data-testid="login-password-input"`
  - `data-testid="login-submit-button"`

**UI:**
- Clean card-based design
- Username and password fields
- Error messages in red alert box
- Disabled inputs during loading

### 4. Configuration System ✅

**File:** `frontend/src/config.ts`

**Environment Variables:**
- `VITE_API_URL` - Backend API URL (default: http://localhost:8000)
- `VITE_MULTI_USER` - Multi-user mode flag (default: false)

**Functions:**
```typescript
config.apiUrl: string
config.multiUserMode: boolean
config.isBundled: boolean
isAuthRequired(): boolean
```

**Logic:**
```typescript
// In bundled/Tauri mode: Never require auth
if (config.isBundled) return false

// Otherwise, check environment variable
return config.multiUserMode
```

### 5. API Client Updates ✅

**File:** `frontend/src/services/api.ts`

**JWT Token Interceptor:**
```typescript
// Request interceptor adds JWT token from localStorage
apiClient.interceptors.request.use((config) => {
  const authStorage = localStorage.getItem('auth-storage')
  if (authStorage) {
    const { state } = JSON.parse(authStorage)
    if (state?.token) {
      config.headers.Authorization = `Bearer ${state.token}`
    }
  }
  return config
})
```

**401 Handling:**
```typescript
// Response interceptor clears auth on 401 Unauthorized
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('auth-storage')
      window.location.reload() // Force re-login
    }
    return Promise.reject(error)
  }
)
```

### 6. Auth Wrapper Component ✅

**File:** `frontend/src/components/AuthWrapper.tsx`

**Purpose:** Conditionally show login screen or main app based on authentication state and mode.

**Logic:**
```typescript
export function AuthWrapper({ children }: AuthWrapperProps) {
  const { isAuthenticated } = useAuthStore()

  // Single-user/bundled mode: Skip authentication
  if (!isAuthRequired()) {
    return <>{children}</>
  }

  // Multi-user mode: Require authentication
  if (!isAuthenticated) {
    return <LoginScreen />
  }

  // Authenticated: Show app
  return <>{children}</>
}
```

### 7. App.tsx Integration ✅

**File:** `frontend/src/App.tsx`

**Changes:**
```typescript
import { AuthWrapper } from './components/AuthWrapper'

function App() {
  return (
    <AuthWrapper>
      {/* Main app content */}
    </AuthWrapper>
  )
}
```

**Effect:**
- In single-user mode (VITE_MULTI_USER=false): App loads directly, no login required
- In multi-user mode (VITE_MULTI_USER=true): Login screen shown first
- In bundled/Tauri mode: App always loads directly (no login)

---

## Configuration Files

### `.env` (Local Development)

```bash
# API Base URL (backend)
VITE_API_URL=http://localhost:8000

# Multi-user mode (set to 'true' to require authentication)
# In local/bundled mode, set to 'false' to skip login
VITE_MULTI_USER=false
```

**Default:** `VITE_MULTI_USER=false` - No authentication required for local development

### `.env.example`

Same as .env with documentation for configuration options.

### For Production Multi-User Deployment

Create `.env.production`:
```bash
VITE_API_URL=https://your-api-server.com
VITE_MULTI_USER=true
```

Or set environment variables in deployment:
```bash
VITE_MULTI_USER=true npm run build
```

---

## Authentication Flow

### Single-User Mode (Local/Bundled)

```
┌─────────────┐
│  App Loads  │
└──────┬──────┘
       │
       ▼
┌──────────────────┐
│ isAuthRequired() │──── Returns false
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│  Show Main App   │
└──────────────────┘
```

### Multi-User Mode

```
┌─────────────┐
│  App Loads  │
└──────┬──────┘
       │
       ▼
┌──────────────────┐
│ isAuthRequired() │──── Returns true
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│ isAuthenticated? │
└──────┬───────────┘
       │
       ├─── No ───► ┌────────────────┐
       │            │ Show Login Form │
       │            └────────┬────────┘
       │                     │
       │                     ▼
       │            ┌──────────────────┐
       │            │ User Enters Creds│
       │            └────────┬─────────┘
       │                     │
       │                     ▼
       │            ┌──────────────────┐
       │            │  POST /auth/login│
       │            └────────┬─────────┘
       │                     │
       │                     ▼
       │            ┌──────────────────┐
       │            │ Store JWT Token  │
       │            └────────┬─────────┘
       │                     │
       └─── Yes ────────────┘
                             │
                             ▼
                    ┌──────────────────┐
                    │  Show Main App   │
                    └──────────────────┘
```

---

## Testing

### Test Authentication Manually

#### Single-User Mode (Default)
```bash
cd frontend
npm run dev
```

**Expected:** App loads immediately without login screen.

#### Multi-User Mode
```bash
# 1. Enable multi-user mode
echo "VITE_MULTI_USER=true" > .env

# 2. Start backend with admin user
cd ../backend
uv run python scripts/create_admin.py --username admin --email admin@test.com --password test123

# 3. Start frontend
cd ../frontend
npm run dev
```

**Expected:**
1. Login screen appears
2. Enter username: `admin`, password: `test123`
3. Click "Login"
4. Main app loads after successful authentication

### Test Token Persistence

1. Log in successfully
2. Refresh page (F5)
3. **Expected:** Still logged in (token persisted in localStorage)

### Test 401 Handling

1. Log in successfully
2. Open DevTools → Application → Local Storage
3. Delete `auth-storage` key
4. Make an API call (e.g., switch project)
5. **Expected:** Page reloads and shows login screen again

### Test Bundled Mode

Bundled mode (Tauri) automatically disables authentication:

```typescript
config.isBundled = '__TAURI__' in window
```

**Expected:** In Tauri app, authentication is always skipped regardless of VITE_MULTI_USER setting.

---

## File Structure

```
frontend/src/
├── stores/
│   └── authStore.ts                 # NEW - Zustand auth store
├── services/
│   ├── api.ts                       # UPDATED - JWT interceptors
│   └── authService.ts               # NEW - Auth API calls
├── components/
│   ├── login-form.tsx               # UPDATED - Functional login
│   └── AuthWrapper.tsx              # NEW - Conditional auth wrapper
├── config.ts                        # NEW - Environment configuration
└── App.tsx                          # UPDATED - Wrapped with AuthWrapper
```

---

## Dependencies

All dependencies were already installed via `npx shadcn@latest add login-01`:

- `zustand` - State management
- `zustand/middleware` - Persistence middleware
- `axios` - HTTP client (already installed)
- `@shadcn/ui` components:
  - Card
  - Input
  - Button
  - Label

---

## Environment Variables Reference

| Variable | Values | Default | Description |
|----------|--------|---------|-------------|
| `VITE_API_URL` | URL string | `http://localhost:8000` | Backend API base URL |
| `VITE_MULTI_USER` | `true` / `false` | `false` | Enable multi-user authentication |

---

## Security Considerations

### JWT Token Storage

**Method:** localStorage via Zustand persist middleware

**Pros:**
- Simple implementation
- Persists across page reloads
- Automatic serialization/deserialization

**Cons:**
- Vulnerable to XSS attacks
- Not ideal for highly sensitive applications

**Future Improvement:**
- Consider httpOnly cookies for enhanced security
- Implement refresh tokens for longer sessions

### Token Expiration

**Current:** Backend sets token expiration (default: 1 hour)

**Frontend Handling:**
- 401 responses trigger automatic logout
- User must log in again after token expires

**Future Improvement:**
- Implement automatic token refresh before expiration
- Show warning before session expires

---

## Troubleshooting

### Problem: Login screen shows in bundled mode
**Solution:** Check that `__TAURI__` is defined in window object. The Tauri runtime should automatically set this.

### Problem: 401 errors on API calls
**Solution:**
1. Check that VITE_MULTI_USER=false in .env (for local development)
2. Verify backend is running with MULTI_USER=false (matches frontend)
3. If MULTI_USER=true, ensure you're logged in and token is present in localStorage

### Problem: Token not persisting
**Solution:**
1. Check browser's localStorage in DevTools
2. Look for `auth-storage` key
3. Ensure Zustand persist middleware is working (check console for errors)

### Problem: Cannot log in
**Solution:**
1. Check backend is running (http://localhost:8000/health)
2. Verify admin user exists: `cd backend && uv run python scripts/create_admin.py`
3. Check browser console for error messages
4. Verify correct username/password

---

## Next Steps (Phase 3)

### 1. Project Context Management

Currently, API calls need `project_name` parameter. Two approaches:

**Option A: Add to all API calls**
```typescript
api.getActivities(databaseName, projectName, offset, limit)
```

**Option B: Store in Zustand**
```typescript
// In authStore or new projectStore
currentProject: string | null
setCurrentProject(project: string)
```

Then include in API interceptor:
```typescript
config.params = {
  ...config.params,
  project_name: projectStore.getState().currentProject
}
```

### 2. User Profile UI

Add user indicator to header:
- Show username
- Logout button
- Switch project dropdown

### 3. Permission-Based UI

Show/hide features based on user permissions:
```typescript
const { user } = useAuthStore()
const canEdit = user?.permission === 'write' || user?.permission === 'owner'

{canEdit && <Button>Create Activity</Button>}
```

### 4. Registration UI

Add registration form for new users (currently only login is implemented).

### 5. Password Reset

Implement "Forgot password?" functionality (backend support needed).

---

## Summary

✅ **Frontend Authentication: COMPLETE**

**Implemented:**
- JWT-based authentication with Zustand
- shadcn/ui login form component
- Automatic token persistence
- Conditional authentication based on deployment mode
- Single-user mode (local/bundled) - no login required
- Multi-user mode - login required with JWT tokens
- API client JWT interceptors
- 401 error handling with automatic logout

**Key Benefit:**
The same codebase works for both:
- **Local/bundled deployment** (single-user, no auth)
- **Multi-user deployment** (authentication required)

Simply toggle `VITE_MULTI_USER` environment variable!

**Ready for:**
- Local development (single-user mode)
- Multi-user production deployment
- Tauri bundled application (auth automatically skipped)
