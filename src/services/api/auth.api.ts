import type { CurrentUser, TokenResponse } from '../../shared/types/api'
import { apiClient } from '../http/client'

interface LoginPayload {
  username_or_email: string
  password: string
}

export async function login(payload: LoginPayload) {
  const { data } = await apiClient.post<TokenResponse>('/api/v1/auth/login', payload)
  return data
}

/**
 * Authoritative source for the current user's identity AND permissions.
 * Permissions live here now (not in the JWT), so the portal must call this
 * after login and on app load to know what the user can do.
 */
export async function getCurrentUser() {
  const { data } = await apiClient.get<CurrentUser>('/api/v1/auth/me')
  return data
}
