import type { User } from '../types/api'

export type AdminPermission =
  | 'dashboard:read'
  | 'products:read'
  | 'products:write'
  | 'categories:read'
  | 'categories:write'
  | 'orders:read'
  | 'users:read'
  | 'users:write'
  | 'coupons:read'
  | 'coupons:write'
  | 'blogs:read'
  | 'blogs:write'
  | 'roles:read'
  | 'roles:write'
  | 'settings:read'

const permissionAliases: Record<AdminPermission, string[]> = {
  'dashboard:read': ['dashboard:read'],
  'products:read': ['product:read', 'product read', 'products:read'],
  'products:write': ['product:update', 'product:create', 'product:delete', 'products:write'],
  'categories:read': ['category:read', 'category read', 'categories:read'],
  'categories:write': ['category:update', 'category:create', 'category:delete', 'categories:write'],
  'orders:read': ['order:read', 'orders:read'],
  'users:read': ['user:read', 'users:read'],
  'users:write': ['user:create', 'user:update', 'user:delete', 'users:write'],
  'coupons:read': ['coupon:read', 'coupons:read'],
  'coupons:write': ['coupon:update', 'coupon:create', 'coupon:delete', 'coupons:write'],
  'blogs:read': ['blog:read', 'blogs:read'],
  'blogs:write': ['blog:update', 'blog:create', 'blog:delete', 'blogs:write'],
  'roles:read': ['role:read', 'roles:read'],
  'roles:write': ['role:create', 'role:update', 'role:delete', 'roles:write'],
  'settings:read': ['settings:read'],
}

export function hasPermission(user: User | undefined, permissions: string[] | null, needed: AdminPermission) {
  if (!user) {
    return false
  }

  if (user.is_admin) {
    return true
  }

  if (permissions === null) {
    return true
  }

  const normalizedUserPermissions = permissions.map((permission) => permission.toLowerCase())
  const aliases = permissionAliases[needed]

  return aliases.some((alias) => normalizedUserPermissions.includes(alias.toLowerCase()))
}
