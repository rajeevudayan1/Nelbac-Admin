import type { Blog, PaginatedResponse } from '../../shared/types/api'
import { apiClient } from '../http/client'

interface ListBlogsParams {
  page?: number
  page_size?: number
  search?: string
  status_filter?: Blog['status']
  author_id?: number
}

export async function listAdminBlogs(params: ListBlogsParams = {}) {
  const { data } = await apiClient.get<PaginatedResponse<Blog>>('/api/v1/blogs/admin', { params })
  return data
}

interface BlogPayload {
  title: string
  content: string
  status: Blog['status']
  excerpt?: string
  featured_image?: string
  is_featured?: boolean
  meta_title?: string
  meta_description?: string
  tags?: string
}

function buildBlogFormData(payload: BlogPayload, file?: File) {
  const formData = new FormData()
  formData.append('title', payload.title)
  formData.append('content', payload.content)
  formData.append('status_value', payload.status)

  if (payload.excerpt) {
    formData.append('excerpt', payload.excerpt)
  }

  if (payload.meta_title) {
    formData.append('meta_title', payload.meta_title)
  }

  if (payload.meta_description) {
    formData.append('meta_description', payload.meta_description)
  }

  if (payload.tags) {
    formData.append('tags', payload.tags)
  }

  formData.append('is_featured', String(Boolean(payload.is_featured)))

  if (file) {
    formData.append('file', file)
  }

  return formData
}

export async function createBlog(payload: BlogPayload, file?: File) {
  if (file) {
    const formData = buildBlogFormData(payload, file)
    const { data } = await apiClient.post<Blog>('/api/v1/blogs/admin/with-image', formData)
    return data
  }

  const { data } = await apiClient.post<Blog>('/api/v1/blogs/admin', payload)
  return data
}

export async function uploadBlogImage(file: File) {
  const formData = new FormData()
  formData.append('file', file)

  const { data } = await apiClient.post<Record<string, string>>('/api/v1/blogs/admin/upload-image', formData)

  const imageUrl = data.url ?? data.image_url ?? data.featured_image ?? data.file_url

  if (!imageUrl) {
    throw new Error('Image uploaded, but no URL was returned by the API.')
  }

  return imageUrl
}

export async function updateBlog(blogId: number, payload: Partial<BlogPayload>) {
  const { data } = await apiClient.put<Blog>(`/api/v1/blogs/admin/${blogId}`, payload)
  return data
}

export async function deleteBlog(blogId: number) {
  await apiClient.delete(`/api/v1/blogs/admin/${blogId}`)
}

export async function publishBlog(blogId: number) {
  const { data } = await apiClient.post<Blog>(`/api/v1/blogs/admin/${blogId}/publish`)
  return data
}

export async function unpublishBlog(blogId: number) {
  const { data } = await apiClient.post<Blog>(`/api/v1/blogs/admin/${blogId}/unpublish`)
  return data
}
