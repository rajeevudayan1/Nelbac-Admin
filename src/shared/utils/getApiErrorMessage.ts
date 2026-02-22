import type { AxiosError } from 'axios'

interface ErrorDetail {
  msg?: string
}

interface ApiErrorBody {
  detail?: string | ErrorDetail[]
}

export function getApiErrorMessage(error: unknown, fallbackMessage: string) {
  const axiosError = error as AxiosError<ApiErrorBody>
  const detail = axiosError.response?.data?.detail

  if (typeof detail === 'string' && detail.trim()) {
    return detail
  }

  if (Array.isArray(detail) && detail.length > 0 && detail[0]?.msg) {
    return detail[0].msg
  }

  if (axiosError.message) {
    return axiosError.message
  }

  return fallbackMessage
}
