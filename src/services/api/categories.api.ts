import type { Category } from '../../shared/types/api'
import { apiClient } from '../http/client'

export async function listCategories() {
  const { data } = await apiClient.get<Category[]>('/api/v1/categories', {
    params: { active_only: false },
  })

  return data
}

interface CategoryPayload {
  name: string
  description?: string
  is_active?: boolean
  display_order?: number
}

export async function createCategory(payload: CategoryPayload) {
  const { data } = await apiClient.post<Category>('/api/v1/categories', payload)
  return data
}

export async function updateCategory(categoryId: number, payload: Partial<CategoryPayload>) {
  const { data } = await apiClient.put<Category>(`/api/v1/categories/${categoryId}`, payload)
  return data
}

export async function deleteCategory(categoryId: number) {
  await apiClient.delete(`/api/v1/categories/${categoryId}`)
}
