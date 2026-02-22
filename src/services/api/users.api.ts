import type { PaginatedResponse, User } from '../../shared/types/api'
import { apiClient } from '../http/client'

interface ListUsersParams {
  page?: number
  page_size?: number
  search?: string
  is_active?: boolean
  is_verified?: boolean
  role_id?: number
}

export async function listUsers(params: ListUsersParams = {}) {
  const { data } = await apiClient.get<PaginatedResponse<User>>('/api/v1/users', { params })
  return data
}

interface CreateUserPayload {
  email: string
  username: string
  password: string
  full_name?: string
  phone?: string
  is_active?: boolean
  is_verified?: boolean
  is_admin?: boolean
  role_id?: number | null
}

interface UpdateUserPayload {
  full_name?: string
  phone?: string
  email?: string
  is_active?: boolean
  is_verified?: boolean
  is_admin?: boolean
  role_id?: number | null
}

export async function createUser(payload: CreateUserPayload) {
  const { data } = await apiClient.post<User>('/api/v1/users', payload)
  return data
}

export async function updateUser(userId: number, payload: UpdateUserPayload) {
  const { data } = await apiClient.put<User>(`/api/v1/users/${userId}`, payload)
  return data
}

export async function deleteUser(userId: number) {
  await apiClient.delete(`/api/v1/users/${userId}`)
}
