import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom'
import type { ReactElement } from 'react'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { type AdminPermission } from '../shared/auth/accessControl'
import { BlogCreatePage } from '../features/blogs/pages/BlogCreatePage'
import { BlogEditPage } from '../features/blogs/pages/BlogEditPage'
import { BlogListPage } from '../features/blogs/pages/BlogListPage'
import { EmailTemplatesPage } from '../features/emailTemplates/pages/EmailTemplatesPage'
import { EmailTemplateEditPage } from '../features/emailTemplates/pages/EmailTemplateEditPage'
import { AccessDeniedPage } from '../features/common/pages/AccessDeniedPage'
import { CategoriesPage } from '../features/categories/pages/CategoriesPage'
import { NotFoundPage } from '../features/common/pages/NotFoundPage'
import { CouponsPage } from '../features/coupons/pages/CouponsPage'
import { DashboardPage } from '../features/dashboard/pages/DashboardPage'
import { OrdersPage } from '../features/orders/pages/OrdersPage'
import { CreateOrderPage } from '../features/orders/pages/CreateOrderPage'
import { DeliveryPage } from '../features/delivery/pages/DeliveryPage'
import { ProductCreatePage, ProductEditPage } from '../features/products/pages/ProductFormPage'
import { ProductsPage } from '../features/products/pages/ProductsPage.tsx'
import { SettingsPage } from '../features/settings/pages/SettingsPage'
import { CustomersPage } from '../features/users/pages/CustomersPage'
import { RolesPage } from '../features/roles/pages/RolesPage'
import { UsersPage } from '../features/users/pages/UsersPage'
import { AdminLayout } from '../layouts/AdminLayout'
import { useAccessControl } from '../shared/hooks/useAccessControl'
import { hasAccessToken } from '../services/http/tokenStorage'

function RequireAuth() {
  if (!hasAccessToken()) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}

function RedirectIfAuthenticated() {
  if (hasAccessToken()) {
    return <Navigate to="/" replace />
  }

  return <LoginPage />
}

function RequirePermission({ permission, children }: { permission: AdminPermission; children: ReactElement }) {
  const { canAccess, isLoading } = useAccessControl()

  if (isLoading) {
    return <section className="page-section">Checking permissions...</section>
  }

  if (!canAccess(permission)) {
    return <AccessDeniedPage />
  }

  return children
}

export const appRouter = createBrowserRouter([
  {
    path: '/login',
    element: <RedirectIfAuthenticated />,
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { path: '/', element: <RequirePermission permission="dashboard:read"><DashboardPage /></RequirePermission> },
          { path: '/products', element: <RequirePermission permission="products:read"><ProductsPage /></RequirePermission> },
          { path: '/products/create', element: <RequirePermission permission="products:write"><ProductCreatePage /></RequirePermission> },
          { path: '/products/:productId/edit', element: <RequirePermission permission="products:write"><ProductEditPage /></RequirePermission> },
          { path: '/categories', element: <RequirePermission permission="categories:read"><CategoriesPage /></RequirePermission> },
          { path: '/orders', element: <RequirePermission permission="orders:read"><OrdersPage /></RequirePermission> },
          { path: '/orders/create', element: <RequirePermission permission="orders:write"><CreateOrderPage /></RequirePermission> },
          { path: '/delivery', element: <RequirePermission permission="delivery:read"><DeliveryPage /></RequirePermission> },
          { path: '/users', element: <RequirePermission permission="users:read"><UsersPage /></RequirePermission> },
          { path: '/customers', element: <RequirePermission permission="users:read"><CustomersPage /></RequirePermission> },
          { path: '/coupons', element: <RequirePermission permission="coupons:read"><CouponsPage /></RequirePermission> },
          { path: '/blogs', element: <RequirePermission permission="blogs:read"><BlogListPage /></RequirePermission> },
          { path: '/blogs/create', element: <RequirePermission permission="blogs:write"><BlogCreatePage /></RequirePermission> },
          { path: '/blogs/:blogId/edit', element: <RequirePermission permission="blogs:write"><BlogEditPage /></RequirePermission> },
          { path: '/email-templates', element: <RequirePermission permission="email_templates:read"><EmailTemplatesPage /></RequirePermission> },
          { path: '/email-templates/:templateKey/edit', element: <RequirePermission permission="email_templates:write"><EmailTemplateEditPage /></RequirePermission> },
          { path: '/roles', element: <RequirePermission permission="roles:read"><RolesPage /></RequirePermission> },
          { path: '/settings', element: <RequirePermission permission="settings:read"><SettingsPage /></RequirePermission> },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
])
