import type { Coupon, PaginatedResponse } from '../../shared/types/api'
import { apiClient } from '../http/client'

interface ListCouponsParams {
  page?: number
  page_size?: number
  search?: string
}

interface CouponPayload {
  code: string
  coupon_type: Coupon['coupon_type']
  discount_value: number
  is_active: boolean
}

export async function listCoupons(params: ListCouponsParams = {}) {
  const { data } = await apiClient.get<PaginatedResponse<Coupon>>('/api/v1/coupons', { params })
  return data
}

export async function createCoupon(payload: CouponPayload) {
  const { data } = await apiClient.post<Coupon>('/api/v1/coupons', payload)
  return data
}

export async function updateCoupon(couponId: number, payload: Partial<CouponPayload>) {
  const { data } = await apiClient.put<Coupon>(`/api/v1/coupons/${couponId}`, payload)
  return data
}

export async function deleteCoupon(couponId: number) {
  await apiClient.delete(`/api/v1/coupons/${couponId}`)
}
