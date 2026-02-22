import type { PaginatedResponse, Product } from '../../shared/types/api'
import { apiClient } from '../http/client'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function toStatus(value: unknown): Product['status'] {
  if (value === 'active' || value === 'inactive' || value === 'out_of_stock' || value === 'discontinued') {
    return value
  }

  if (typeof value === 'string') {
    const normalized = value.toLowerCase()
    if (normalized === 'available' || normalized === 'in_stock') {
      return 'active'
    }
    if (normalized === 'outofstock' || normalized === 'out-of-stock' || normalized === 'unavailable') {
      return 'out_of_stock'
    }
    if (normalized === 'disabled') {
      return 'inactive'
    }
  }

  return 'active'
}

function toNumber(value: unknown, fallback = 0) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (typeof value === 'string') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) {
      return parsed
    }
  }

  return fallback
}

function toStringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

function findProductNode(payload: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 8 || !isRecord(payload)) {
    return null
  }

  if ('name' in payload || 'slug' in payload || 'price' in payload || 'features' in payload || 'specifications' in payload) {
    return payload
  }

  const nestedKeys = ['item', 'product', 'data', 'result', 'payload'] as const

  for (const key of nestedKeys) {
    const nested = payload[key]
    const found = findProductNode(nested, depth + 1)
    if (found) {
      return found
    }
  }

  return null
}

function mapProductDetailToProduct(payload: unknown): Product | null {
  const node = findProductNode(payload)
  if (!node) {
    return null
  }

  const priceNode = isRecord(node.price) ? node.price : null
  const availabilityNode = isRecord(node.availability) ? node.availability : null
  const descriptionNode = isRecord(node.description) ? node.description : null
  const mediaNode = isRecord(node.media) ? node.media : null
  const featuresNode = isRecord(node.features) ? node.features : null
  const specificationsNode = isRecord(node.specifications) ? node.specifications : null
  const seoNode = isRecord(node.seo) ? node.seo : null

  const gallery = Array.isArray(mediaNode?.gallery)
    ? mediaNode?.gallery.filter((item): item is string => typeof item === 'string')
    : []

  const highlights = Array.isArray(node.highlights)
    ? node.highlights
        .filter(isRecord)
        .map((item) => ({
          label: typeof item.label === 'string' ? item.label : '',
          value: typeof item.value === 'string' ? item.value : '',
          icon: typeof item.icon === 'string' ? item.icon : undefined,
        }))
    : []

  const featuresSummary = Array.isArray(featuresNode?.summary)
    ? featuresNode.summary.filter((item): item is string => typeof item === 'string')
    : []

  const featuresDetailed = Array.isArray(featuresNode?.detailed)
    ? featuresNode.detailed
        .filter(isRecord)
        .map((item) => ({
          title: typeof item.title === 'string' ? item.title : '',
          subtitle: typeof item.subtitle === 'string' ? item.subtitle : undefined,
          description: typeof item.description === 'string' ? item.description : '',
          image: typeof item.image === 'string' ? item.image : undefined,
        }))
    : []

  const specsOverview = isRecord(specificationsNode?.overview)
    ? Object.fromEntries(
        Object.entries(specificationsNode.overview)
          .filter(([, value]) => typeof value === 'string')
          .map(([key, value]) => [key, value as string]),
      )
    : {}

  const specsTechnical = Array.isArray(specificationsNode?.technical)
    ? specificationsNode.technical
        .filter(isRecord)
        .map((item) => ({
          label: typeof item.label === 'string' ? item.label : '',
          value: typeof item.value === 'string' ? item.value : '',
          icon: typeof item.icon === 'string' ? item.icon : undefined,
        }))
    : []

  const now = new Date().toISOString()
  const idNumber = toNumber(node.id, 0)

  return {
    id: idNumber,
    name: typeof node.name === 'string' ? node.name : '',
    tagline: toStringOrNull(node.tagline),
    category_label: toStringOrNull(node.category_label) ?? toStringOrNull(node.category),
    description: toStringOrNull(descriptionNode?.short) ?? toStringOrNull(node.description),
    description_long: toStringOrNull(descriptionNode?.long) ?? toStringOrNull(node.description_long),
    short_description: toStringOrNull(descriptionNode?.short) ?? toStringOrNull(node.short_description),
    slug: typeof node.slug === 'string' ? node.slug : '',
    price: toNumber(priceNode?.amount, toNumber(node.price, 0)),
    price_currency: toStringOrNull(priceNode?.currency) ?? toStringOrNull(node.price_currency),
    compare_price: typeof priceNode?.comparePrice === 'number' ? priceNode.comparePrice : typeof node.compare_price === 'number' ? node.compare_price : null,
    sku: typeof node.sku === 'string' && node.sku.trim().length > 0 ? node.sku : typeof node.slug === 'string' ? node.slug : '',
    stock_quantity: toNumber(node.stockQuantity, toNumber(node.stock_quantity, availabilityNode?.inStock ? 1 : 0)),
    estimated_delivery: toStringOrNull(availabilityNode?.estimatedDelivery) ?? toStringOrNull(node.estimated_delivery),
    media_video_url: isRecord(mediaNode?.video) ? toStringOrNull(mediaNode.video.url) : toStringOrNull(node.media_video_url),
    media_video_type: isRecord(mediaNode?.video) ? toStringOrNull(mediaNode.video.type) : toStringOrNull(node.media_video_type),
    media_video_provider: 'upload',
    media_gallery: gallery,
    highlights,
    features_summary: featuresSummary,
    features_detailed: featuresDetailed,
    specifications_overview: specsOverview,
    specifications_technical: specsTechnical,
    seo_meta_title: toStringOrNull(seoNode?.metaTitle) ?? toStringOrNull(node.seo_meta_title),
    seo_meta_description: toStringOrNull(seoNode?.metaDescription) ?? toStringOrNull(node.seo_meta_description),
    seo_keywords: Array.isArray(seoNode?.keywords)
      ? seoNode.keywords.filter((item): item is string => typeof item === 'string')
      : Array.isArray(node.seo_keywords)
        ? node.seo_keywords.filter((item): item is string => typeof item === 'string')
        : [],
    category_id: typeof node.categoryId === 'number' ? node.categoryId : typeof node.category_id === 'number' ? node.category_id : null,
    brand: toStringOrNull(node.brand),
    status: toStatus(availabilityNode?.status ?? node.status),
    is_featured: typeof node.isFeatured === 'boolean' ? node.isFeatured : typeof node.is_featured === 'boolean' ? node.is_featured : false,
    cost_price: typeof priceNode?.costPrice === 'number' ? priceNode.costPrice : typeof node.cost_price === 'number' ? node.cost_price : null,
    barcode: toStringOrNull(node.barcode),
    low_stock_threshold: typeof node.lowStockThreshold === 'number' ? node.lowStockThreshold : typeof node.low_stock_threshold === 'number' ? node.low_stock_threshold : 10,
    weight: toStringOrNull(node.weight),
    dimensions: toStringOrNull(node.dimensions),
    images: Array.isArray(mediaNode?.images)
      ? mediaNode.images
          .filter(isRecord)
          .map((image, index) => ({
            id: index + 1,
            product_id: idNumber,
            image_url: typeof image.url === 'string' ? image.url : '',
            alt_text: typeof image.alt === 'string' ? image.alt : null,
            image_type: typeof image.type === 'string' ? image.type : null,
            is_primary: index === 0,
          }))
      : undefined,
    average_rating: typeof node.average_rating === 'number' ? node.average_rating : undefined,
    is_in_stock: typeof availabilityNode?.inStock === 'boolean' ? availabilityNode.inStock : undefined,
    created_at: typeof node.created_at === 'string' ? node.created_at : now,
    updated_at: typeof node.updated_at === 'string' ? node.updated_at : now,
  }
}

interface ListProductsParams {
  page?: number
  page_size?: number
  search?: string
  status?: Product['status']
  category_id?: number
}

export async function listProducts(params: ListProductsParams = {}) {
  const { data } = await apiClient.get<PaginatedResponse<Product>>('/api/v1/products', { params })
  return data
}

export async function getProduct(productId: number) {
  const { data } = await apiClient.get<unknown>(`/api/v1/products/${productId}`)
  return mapProductDetailToProduct(data) ?? (data as Product)
}

export interface ProductPayload {
  name: string
  tagline?: string | null
  category_label?: string | null
  description?: string | null
  description_long?: string | null
  short_description?: string | null
  price: number
  price_currency?: string | null
  compare_price?: number | null
  sku: string
  stock_quantity: number
  estimated_delivery?: string | null
  media_video_url?: string | null
  media_video_type?: string | null
  media_video_provider?: string | null
  media_gallery?: string[]
  highlights?: Array<{ label: string; value: string; icon?: string }>
  features_summary?: string[]
  features_detailed?: Array<{ title: string; subtitle?: string; description: string; image?: string }>
  specifications_overview?: Record<string, string>
  specifications_technical?: Array<{ label: string; value: string; icon?: string }>
  seo_meta_title?: string | null
  seo_meta_description?: string | null
  seo_keywords?: string[]
  category_id?: number | null
  brand?: string | null
  status: Product['status']
  is_featured?: boolean
  cost_price?: number | null
  barcode?: string | null
  low_stock_threshold?: number | null
  weight?: string | null
  dimensions?: string | null
}

export async function createProduct(payload: ProductPayload) {
  const { data } = await apiClient.post<Product>('/api/v1/products', payload)
  return data
}

export async function updateProduct(productId: number, payload: Partial<ProductPayload>) {
  const { data } = await apiClient.put<Product>(`/api/v1/products/${productId}`, payload)
  return data
}

export async function patchProduct(productId: number, payload: Partial<ProductPayload>) {
  const { data } = await apiClient.patch<Product>(`/api/v1/products/${productId}`, payload)
  return data
}

export async function deleteProduct(productId: number) {
  await apiClient.delete(`/api/v1/products/${productId}`)
}
