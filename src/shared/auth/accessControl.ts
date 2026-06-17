import type { CurrentUser } from '../types/api'

export type AdminPermission =
  | 'dashboard:read'
  | 'products:read'
  | 'products:write'
  | 'categories:read'
  | 'categories:write'
  | 'orders:read'
  | 'orders:write'
  | 'delivery:read'
  | 'delivery:write'
  | 'users:read'
  | 'users:write'
  | 'coupons:read'
  | 'coupons:write'
  | 'blogs:read'
  | 'blogs:write'
  | 'roles:read'
  | 'roles:write'
  | 'settings:read'
  | 'email_templates:read'
  | 'email_templates:write'

/**
 * Backend permission strings are `resource:action`, where action is one of
 * read | create | update | delete (e.g. "products:create"). The portal models
 * access as `resource:read` / `resource:write`:
 *   - read  → satisfied by `<resource>:read`
 *   - write → satisfied by ANY of create / update / delete (or a literal :write)
 *
 * `RESOURCE_ALIASES` maps the portal's resource key to the spelling(s) the
 * backend may use, tolerating singular/plural drift (e.g. products vs product).
 */
const RESOURCE_ALIASES: Record<string, string[]> = {
  dashboard: ['dashboard'],
  products: ['products', 'product'],
  categories: ['categories', 'category'],
  orders: ['orders', 'order'],
  delivery: ['delivery'],
  users: ['users', 'user'],
  coupons: ['coupons', 'coupon'],
  blogs: ['blogs', 'blog'],
  roles: ['roles', 'role'],
  settings: ['settings'],
  email_templates: ['email_templates', 'email_template'],
}

const WRITE_ACTIONS = ['write', 'create', 'update', 'delete']
const READ_ACTIONS = ['read']

export function hasPermission(user: CurrentUser | undefined, permissions: string[] | null, needed: AdminPermission) {
  if (!user) {
    return false
  }

  // Only super admins bypass all checks. NOTE: every portal user has
  // is_admin === true (this is the admin console), so is_admin must NOT grant a
  // bypass — otherwise permission filtering is defeated for everyone.
  if (user.is_superuser) {
    return true
  }

  // No permissions resolved (not yet loaded, or none granted) → deny.
  // The permission list now comes directly from /auth/me; a missing list is
  // never an implicit grant.
  if (permissions === null) {
    return false
  }

  const granted = new Set(permissions.map((permission) => permission.toLowerCase()))

  const [resourceKey, action] = needed.split(':')
  const resources = RESOURCE_ALIASES[resourceKey] ?? [resourceKey]
  const actions = action === 'write' ? WRITE_ACTIONS : READ_ACTIONS

  return resources.some((resource) => actions.some((act) => granted.has(`${resource}:${act}`)))
}
