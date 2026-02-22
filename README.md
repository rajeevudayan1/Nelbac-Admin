# NelBac Admin Panel

Clean, modular React admin panel for NelBac e-commerce + branding operations.

Backend source:
- Swagger Docs: http://localhost:8000/docs
- OpenAPI JSON: http://localhost:8000/openapi.json

## Tech Stack

- React + TypeScript + Vite
- React Router
- TanStack Query
- Axios
- Lucide React

## Quick Start

1. Install dependencies
   ```bash
   npm install
   ```
2. Create local env
   ```bash
   cp .env.example .env
   ```
3. Run app
   ```bash
   npm run dev
   ```

## Environment

### Local

```env
VITE_API_BASE_URL=http://localhost:8000
```

### Production

Use `.env.production.example`:

```env
VITE_API_BASE_URL=https://your-production-api-domain.com
```

## Folder Structure

```text
src/
  app/
    providers/
    queryClient.ts
    router.tsx
  features/
    auth/
    dashboard/
    products/
    categories/
    orders/
    users/
    coupons/
    blogs/
    settings/
    common/
  layouts/
    AdminLayout.tsx
  services/
    api/
    http/
  shared/
    auth/
    components/
    config/
    hooks/
    types/
    utils/
```

## Implemented Modules

- Auth + profile: `/api/v1/auth/login`, `/api/v1/auth/refresh`, `/api/v1/users/me`
- Products CRUD: `/api/v1/products`
- Categories CRUD: `/api/v1/categories`
- Orders listing/stats: `/api/v1/orders/admin/all`, `/api/v1/orders/admin/stats`
- Users listing: `/api/v1/users`
- Coupons CRUD: `/api/v1/coupons`
- Blogs CRUD: `/api/v1/blogs/admin`

## Upgrades Completed (1 → 5)

1. Dashboard analytics upgrade
   - KPI summary cards
   - Orders trend bars
   - Top products/blogs panels

2. UI role-based access control
   - Permission-aware sidebar
   - Permission-protected routes
   - Access denied page

3. Better auth/session handling
   - Refresh token flow on 401
   - Retry original request after refresh
   - Auto-logout when refresh fails

4. Advanced table UX
   - Column visibility menu
   - Sticky table headers
   - CSV export
   - Saved table column preferences
   - Search, sorting, pagination

5. Production readiness polish
   - Loading skeletons in tables
   - Global error boundary
   - Improved empty states and docs
   - Production env template

## Build

```bash
npm run build
```
