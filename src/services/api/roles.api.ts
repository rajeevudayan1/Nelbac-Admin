import { apiClient } from '../http/client'
import type { PaginatedResponse, Role, RoleWithPermissions } from '../../shared/types/api'

export async function getRolePermissions(roleId: number) {
  const { data } = await apiClient.get<string[]>(`/api/v1/roles/${roleId}/permissions`)
  return data
}

interface ListRolesParams {
  page?: number
  page_size?: number
  is_active?: boolean
  search?: string
}

export async function listRoles(params: ListRolesParams = {}) {
  const { data } = await apiClient.get<PaginatedResponse<Role>>('/api/v1/roles/', {
    params,
  })
  return data
}

export async function listAllActiveRoles() {
  const pageSize = 10
  let page = 1
  const roles: Role[] = []

  while (true) {
    const response = await listRoles({ page, page_size: pageSize, is_active: true })
    roles.push(...response.items)

    const totalPages = response.pages ?? response.total_pages ?? 1

    if (page >= totalPages) {
      break
    }

    page += 1
  }

  return roles
}

export async function getRole(roleId: number) {
  const { data } = await apiClient.get<RoleWithPermissions>(`/api/v1/roles/${roleId}`)
  return data
}

export async function createRole(payload: { name: string; description?: string; is_active?: boolean; permission_ids?: number[] }) {
  const { data } = await apiClient.post<RoleWithPermissions>('/api/v1/roles/', payload)
  return data
}

export async function updateRole(roleId: number, payload: { name?: string; description?: string | null; is_active?: boolean }) {
  const { data } = await apiClient.put<Role>(`/api/v1/roles/${roleId}`, payload)
  return data
}

export async function deleteRole(roleId: number) {
  await apiClient.delete(`/api/v1/roles/${roleId}`)
}

export async function assignPermissions(roleId: number, permissionIds: number[]) {
  const { data } = await apiClient.post<RoleWithPermissions>(`/api/v1/roles/${roleId}/permissions`, { permission_ids: permissionIds })
  return data
}

export async function removePermissions(roleId: number, permissionIds: number[]) {
  const { data } = await apiClient.delete<RoleWithPermissions>(`/api/v1/roles/${roleId}/permissions`, { data: { permission_ids: permissionIds } })
  return data
}
