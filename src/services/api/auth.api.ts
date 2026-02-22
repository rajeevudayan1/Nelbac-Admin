import type { TokenResponse, User } from '../../shared/types/api'
import { apiClient } from '../http/client'

interface LoginPayload {
  username_or_email: string
  password: string
}

export async function login(payload: LoginPayload) {
  const { data } = await apiClient.post<TokenResponse>('/api/v1/auth/login', payload)
  return data
}

export async function getMyProfile() {
  const { data } = await apiClient.get<User>('/api/v1/users/me')
  return data
}
