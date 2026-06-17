import type { AdminOrderCreatePayload, Order, OrderStats, PaginatedResponse } from '../../shared/types/api'
import { apiClient } from '../http/client'

interface ListOrdersParams {
  page?: number
  page_size?: number
  search?: string
}

export async function listAdminOrders(params: ListOrdersParams = {}) {
  const { data } = await apiClient.get<PaginatedResponse<Order>>('/api/v1/orders/admin/all', { params })
  return data
}

export async function getOrderStats() {
  const { data } = await apiClient.get<OrderStats>('/api/v1/orders/admin/stats')
  return data
}

export async function createAdminOrder(payload: AdminOrderCreatePayload) {
  const { data } = await apiClient.post<Order>('/api/v1/orders/admin', payload)
  return data
}
