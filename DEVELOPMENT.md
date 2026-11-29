# Development Guide

## Project Setup

Use Node.js 24 or newer and npm.

```bash
# Install dependencies
npm ci

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Code Style

This project uses ESLint and Prettier for code quality and consistency.

```bash
# Check for lint errors
npm run lint

# Auto-fix lint errors
npm run lint:fix

# Format code with Prettier
npm run format
```

### Conventions

- **JavaScript/TypeScript**: 4-space indentation, single quotes, no semicolons
- **React components** use PascalCase filenames and typed function components in `.tsx`
- **CSS** uses BEM-like names and page or component selectors

## State Management

Use component state for local interactions and TanStack Query for cached leaderboard requests. The shared client stores live in `src/stores/`.

| Store | File | Purpose |
|-------|------|---------|
| App | `app.ts` | Theme, loading state, page title |
| User | `user.ts` | Auth token, user data, login state |
| Notification | `notification.ts` | Toast messages, error notifications |

## HTTP Requests

Use the configured Axios instance from `src/utils/request.js`:

```js
import { get, post } from '@/utils/request'

// GET request
const data = await get('/api/endpoint')

// POST request
const result = await post('/api/endpoint', { key: 'value' })
```

The instance automatically:
- Injects the bearer token from localStorage
- Redirects to `/login` on 401 responses
- Times out after 10 seconds

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:auth
npm run test:transport
npm run test:card-theme
```

The Playwright suites run against the production build with mocked QAPI responses.

## Commit Convention

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add new feature
fix: fix a bug
docs: update documentation
style: code style changes
refactor: code refactoring
test: add or update tests
chore: build process or tool changes
```

## Directory Structure

```
src/
├── assets/       Static assets and global CSS
├── components/   Reusable React components
├── composables/  React hooks
├── data/         Static data definitions
├── locales/      i18n translation files
├── router/       React Router configuration
├── services/     API service modules
├── stores/       Shared client state
├── utils/        Utility functions
├── pages/        Route components
└── views/        Shared page styles and transport planner logic
```
