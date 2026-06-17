import { apiClient } from '../http/client'
import type {
  DeliveryPincode,
  DeliveryPincodeCreatePayload,
  DeliveryPincodeUpdatePayload,
  PaginatedResponse,
} from '../../shared/types/api'

interface ListPincodesParams {
  page?: number
  page_size?: number
  search?: string
  city?: string
  state?: string
  is_active?: boolean
}

export async function listPincodes(params: ListPincodesParams = {}) {
  const { data } = await apiClient.get<PaginatedResponse<DeliveryPincode>>('/api/v1/delivery', { params })
  return data
}

export async function createPincode(payload: DeliveryPincodeCreatePayload) {
  const { data } = await apiClient.post<DeliveryPincode>('/api/v1/delivery', payload)
  return data
}

export async function updatePincode(pincodeId: number, payload: DeliveryPincodeUpdatePayload) {
  const { data } = await apiClient.put<DeliveryPincode>(`/api/v1/delivery/${pincodeId}`, payload)
  return data
}

export async function deletePincode(pincodeId: number) {
  await apiClient.delete(`/api/v1/delivery/${pincodeId}`)
}

export async function togglePincodeStatus(pincodeId: number) {
  const { data } = await apiClient.patch<DeliveryPincode>(`/api/v1/delivery/${pincodeId}/toggle-status`)
  return data
}

export async function bulkUploadPincodes(pincodes: DeliveryPincodeCreatePayload[]) {
  const { data } = await apiClient.post<{ created?: number; skipped?: number } & Record<string, unknown>>(
    '/api/v1/delivery/bulk',
    { pincodes },
  )
  return data
}
