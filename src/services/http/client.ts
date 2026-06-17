import axios from 'axios'
import type { TokenResponse } from '../../shared/types/api'
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from './tokenStorage'

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'

export const apiClient = axios.create({
  baseURL,
})

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = getRefreshToken()

      if (!refreshToken) {
        return null
      }

      try {
        const { data } = await axios.post<TokenResponse>(`${baseURL}/api/v1/auth/refresh`, {
          refresh_token: refreshToken,
        })

        setTokens(data.access_token, data.refresh_token)
        return data.access_token
      } catch {
        return null
      } finally {
        refreshPromise = null
      }
    })()
  }

  return refreshPromise
}

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken()

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  if (config.data instanceof FormData) {
    delete config.headers['Content-Type']
  } else if (!config.headers['Content-Type']) {
    config.headers['Content-Type'] = 'application/json'
  }

  return config
})

function hardLogout(reason?: string) {
  clearTokens()

  const target = reason ? `/login?reason=${reason}` : '/login'

  // Avoid redirect loops when we're already on the login page.
  if (window.location.pathname !== '/login') {
    window.location.assign(target)
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as { _retry?: boolean; headers: Record<string, string>; url?: string }

    if (error.response?.status !== 401) {
      // 403 (and everything else) is surfaced to the caller so the page can show
      // an "insufficient permissions" state. The body shape is
      // { detail: "Missing required permissions: roles:read" }.
      return Promise.reject(error)
    }

    const rawDetail = error.response?.data?.detail
    const detail = typeof rawDetail === 'string' ? rawDetail : ''

    // Permission/revocation 401s must NOT be refreshed — a silent refresh would
    // mint a fresh valid token and bypass the forced re-login. Hard logout instead.
    if (detail.includes('Permissions have changed')) {
      hardLogout('permissions_changed')
      return Promise.reject(error)
    }

    if (detail.includes('revoked')) {
      hardLogout('session_revoked')
      return Promise.reject(error)
    }

    const isAuthEndpoint =
      originalRequest.url?.includes('/api/v1/auth/login') || originalRequest.url?.includes('/api/v1/auth/refresh')

    // Normal access-token expiry → refresh once, then retry.
    if (!originalRequest?._retry && !isAuthEndpoint) {
      originalRequest._retry = true
      const newAccessToken = await refreshAccessToken()

      if (newAccessToken) {
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`
        return apiClient(originalRequest)
      }
    }

    hardLogout()
    return Promise.reject(error)
  },
)
