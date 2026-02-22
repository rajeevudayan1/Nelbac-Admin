import { apiClient } from '../http/client'
import type { Permission } from '../../shared/types/api'

interface PermissionListResponse {
  items: Permission[]
  total: number
  page: number
  page_size: number
  total_pages: number
}

interface ListPermissionsParams {
  page?: number
  page_size?: number
  resource?: string
  action?: string
  search?: string
}

export async function listPermissions(params: ListPermissionsParams = {}) {
  const { data } = await apiClient.get<PermissionListResponse>('/api/v1/permissions/', { params })
  return data
}

export async function listAllPermissions(): Promise<Permission[]> {
  const pageSize = 100
  let page = 1
  const permissions: Permission[] = []

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const response = await listPermissions({ page, page_size: pageSize })
    permissions.push(...(response.items ?? []))

    const totalPages = response.total_pages ?? 1
    if (page >= totalPages || response.items.length === 0) {
      break
    }

    page += 1
  }

  return permissions
}

export async function getPermission(permissionId: number) {
  const { data } = await apiClient.get<Permission>(`/api/v1/permissions/${permissionId}`)
  return data
}

export async function createPermission(payload: { name: string; resource: string; action: string; description?: string }) {
  const { data } = await apiClient.post<Permission>('/api/v1/permissions/', payload)
  return data
}

export async function updatePermission(permissionId: number, payload: { name?: string; resource?: string; action?: string; description?: string }) {
  const { data } = await apiClient.put<Permission>(`/api/v1/permissions/${permissionId}`, payload)
  return data
}

export async function deletePermission(permissionId: number) {
  await apiClient.delete(`/api/v1/permissions/${permissionId}`)
}

export async function listResources() {
  const { data } = await apiClient.get<string[]>('/api/v1/permissions/resources')
  return data
}

export async function listActions() {
  const { data } = await apiClient.get<string[]>('/api/v1/permissions/actions')
  return data
}

const DEFAULT_PERMISSIONS = [
  { resource: 'products', action: 'read', name: 'products:read', description: 'View products' },
  { resource: 'products', action: 'create', name: 'products:create', description: 'Create products' },
  { resource: 'products', action: 'update', name: 'products:update', description: 'Edit products' },
  { resource: 'products', action: 'delete', name: 'products:delete', description: 'Delete products' },
  { resource: 'orders', action: 'read', name: 'orders:read', description: 'View orders' },
  { resource: 'orders', action: 'create', name: 'orders:create', description: 'Create orders' },
  { resource: 'orders', action: 'update', name: 'orders:update', description: 'Update orders' },
  { resource: 'orders', action: 'delete', name: 'orders:delete', description: 'Delete orders' },
  { resource: 'users', action: 'read', name: 'users:read', description: 'View users' },
  { resource: 'users', action: 'create', name: 'users:create', description: 'Create users' },
  { resource: 'users', action: 'update', name: 'users:update', description: 'Edit users' },
  { resource: 'users', action: 'delete', name: 'users:delete', description: 'Delete users' },
  { resource: 'categories', action: 'read', name: 'categories:read', description: 'View categories' },
  { resource: 'categories', action: 'create', name: 'categories:create', description: 'Create categories' },
  { resource: 'categories', action: 'update', name: 'categories:update', description: 'Edit categories' },
  { resource: 'categories', action: 'delete', name: 'categories:delete', description: 'Delete categories' },
  { resource: 'coupons', action: 'read', name: 'coupons:read', description: 'View coupons' },
  { resource: 'coupons', action: 'create', name: 'coupons:create', description: 'Create coupons' },
  { resource: 'coupons', action: 'update', name: 'coupons:update', description: 'Edit coupons' },
  { resource: 'coupons', action: 'delete', name: 'coupons:delete', description: 'Delete coupons' },
  { resource: 'blogs', action: 'read', name: 'blogs:read', description: 'View blogs' },
  { resource: 'blogs', action: 'create', name: 'blogs:create', description: 'Create blogs' },
  { resource: 'blogs', action: 'update', name: 'blogs:update', description: 'Edit blogs' },
  { resource: 'blogs', action: 'delete', name: 'blogs:delete', description: 'Delete blogs' },
  { resource: 'roles', action: 'read', name: 'roles:read', description: 'View roles' },
  { resource: 'roles', action: 'create', name: 'roles:create', description: 'Create roles' },
  { resource: 'roles', action: 'update', name: 'roles:update', description: 'Edit roles' },
  { resource: 'roles', action: 'delete', name: 'roles:delete', description: 'Delete roles' },
  { resource: 'dashboard', action: 'read', name: 'dashboard:read', description: 'View dashboard' },
  { resource: 'settings', action: 'read', name: 'settings:read', description: 'View settings' },
  { resource: 'settings', action: 'update', name: 'settings:update', description: 'Edit settings' },
]

export async function seedDefaultPermissions(): Promise<{ created: number; skipped: number }> {
  const existing = await listAllPermissions()
  const existingKeys = new Set(existing.map((p) => `${p.resource}:${p.action}`))

  let created = 0
  let skipped = 0

  for (const perm of DEFAULT_PERMISSIONS) {
    const key = `${perm.resource}:${perm.action}`
    if (existingKeys.has(key)) {
      skipped++
      continue
    }
    await createPermission(perm)
    created++
  }

  return { created, skipped }
}
