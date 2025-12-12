# Monorepo Structure Guide

## Overview

This is an npm workspace monorepo with the following structure:

```
salesforce-react-b2b/
├── package.json           # Root workspace config
├── README.md              # Main documentation
│
├── packages/
│   ├── auth-framework/    # OAuth testing framework
│   │   └── package.json   # auth-framework specific deps
│   │
│   └── ecommerce-app/     # Production ecommerce app
│       └── package.json   # ecommerce-app specific deps
│
└── shared/                # Shared utilities
    ├── package.json       # Scoped package @salesforce-b2b/shared
    ├── auth.js
    ├── salesforceClient.js
    └── logger.js
```

## How Workspaces Work

### Single `node_modules` for All Packages

Instead of each package having its own `node_modules/`, npm workspaces create a single shared node_modules at the root. This means:

- ✅ Smaller disk usage
- ✅ Faster dependency resolution
- ✅ Shared dependencies
- ✅ Easy to manage versions

### Installing Dependencies

```bash
# Install all dependencies
npm install

# Install specific workspace dependency
npm install lodash -w auth-framework

# Install dev dependency in shared
npm install --save-dev vitest -w shared

# Install shared package in ecommerce
npm install @salesforce-b2b/shared -w ecommerce-app
```

## Running Commands

### Root Level

```bash
# Run scripts in all packages with the same name
npm run build

# Run script in specific workspace
npm run dev -w auth-framework
npm run test -w ecommerce-app
```

### Specific Package

```bash
cd packages/auth-framework
npm run dev

# Or from root
npm run dev -w auth-framework
```

## Importing Shared Code

From `auth-framework`:
```javascript
import { createSalesforceAuth } from '@salesforce-b2b/shared/auth';
import { createLogger } from '@salesforce-b2b/shared/logger';
```

From `ecommerce-app`:
```javascript
import { createSalesforceClient } from '@salesforce-b2b/shared/salesforceClient';
import { createLogger } from '@salesforce-b2b/shared/logger';
```

## Adding New Packages

1. Create directory: `mkdir packages/new-app`
2. Create `package.json` with name and scripts
3. Add to root `package.json` workspaces array
4. Run `npm install` from root

## Package-Specific Scripts

### auth-framework
```bash
npm run dev -w auth-framework      # Start dev server
npm run build -w auth-framework    # Build for production
npm run preview -w auth-framework  # Preview production build
```

### ecommerce-app
```bash
npm run dev -w ecommerce-app       # Start dev server
npm run build -w ecommerce-app     # Build for production
npm run preview -w ecommerce-app   # Preview production build
```

## Common Patterns

### Share Utilities

Put shared code in `shared/` package and import as:
```javascript
import { utility } from '@salesforce-b2b/shared/module';
```

### Use Same Port with Multiple Apps

Use Vite's `strictPort: false` in `vite.config.js`:
```javascript
server: {
  port: 3001,
  strictPort: false,  // Try next port if 3001 is busy
}
```

### Environment Variables

Each package can have its own `.env` file:
- `packages/auth-framework/.env`
- `packages/ecommerce-app/.env`
- `shared/` (if needed)

## Troubleshooting

**Issue**: `Cannot find module '@salesforce-b2b/shared'`
- Solution: Run `npm install` from root to resolve workspace dependencies

**Issue**: Port already in use
- Solution: Set `strictPort: false` in vite.config.js

**Issue**: Changes in shared aren't reflected
- Solution: Workspaces use symlinks. Restart dev server if needed.

**Issue**: Dependency version conflicts
- Solution: Check root `package-lock.json`. npm handles conflicts automatically.

## Best Practices

1. **Keep shared code minimal** - Only truly shared utilities
2. **Use clear import paths** - `@salesforce-b2b/shared/auth` not relative imports
3. **Document exports** - Each shared file should export a public API
4. **Version lock** - Use exact versions in package.json for shared dependencies
5. **Test independently** - Test each package as if it's standalone

## Development Workflow

```bash
# Initial setup
npm install

# Start development
npm run dev

# Make changes in shared/
# Dev server hot-reloads automatically (usually)

# If changes don't reflect
# Stop dev server, run:
npm install

# Restart dev server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Continuous Integration

For CI/CD, run:
```bash
npm install          # Install all deps
npm run build        # Build all packages
npm run test         # Test all packages
```

---

For questions, see the main [README.md](./README.md)
