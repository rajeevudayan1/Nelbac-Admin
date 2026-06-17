export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  pages?: number
  total_pages?: number
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface Product {
  id: number
  name: string
  tagline?: string | null
  category_label?: string | null
  description?: string | null
  description_long?: string | null
  short_description?: string | null
  slug: string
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
  highlights?: ProductIconStat[]
  features_summary?: string[]
  features_detailed?: ProductFeatureDetail[]
  specifications_overview?: Record<string, string>
  specifications_technical?: ProductIconStat[]
  seo_meta_title?: string | null
  seo_meta_description?: string | null
  seo_keywords?: string[]
  category_id?: number | null
  brand?: string | null
  status: 'active' | 'inactive' | 'out_of_stock' | 'discontinued'
  is_featured: boolean
  cost_price?: number | null
  barcode?: string | null
  low_stock_threshold?: number | null
  weight?: string | null
  dimensions?: string | null
  images?: ProductImage[]
  average_rating?: number
  is_in_stock?: boolean
  created_at: string
  updated_at: string
}

export interface ProductIconStat {
  label: string
  value: string
  icon?: string
}

export interface ProductFeatureDetail {
  title: string
  subtitle?: string
  description: string
  image?: string
}

export interface ProductImage {
  id: number
  product_id: number
  image_url: string
  alt_text?: string | null
  image_type?: string | null
  is_primary?: boolean
  display_order?: number
  created_at?: string
}

export interface Category {
  id: number
  name: string
  slug: string
  is_active: boolean
  display_order: number
  created_at: string
  updated_at: string
}

export interface Order {
  id: number
  order_number: string
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded'
  payment_status: 'pending' | 'paid' | 'failed' | 'refunded'
  total: number
  created_at: string
  updated_at: string
}

export interface AdminOrderItemInput {
  product_id: number
  quantity: number
}

export interface AdminOrderShippingAddress {
  full_name: string
  phone: string
  address_line1: string
  address_line2?: string
  city: string
  state: string
  postal_code: string
  country?: string
}

export interface AdminOrderCreatePayload {
  user_id: number
  items: AdminOrderItemInput[]
  shipping_address: AdminOrderShippingAddress
  payment_method: string
  shipping_method?: string
  coupon_code?: string
  customer_notes?: string
  admin_notes?: string
  status?: Order['status']
  payment_status?: Order['payment_status']
}

export interface OrderStats {
  total_orders: number
  total_revenue: number
  pending_orders: number
  average_order_value: number
}

export interface User {
  id: number
  email: string
  username: string
  full_name: string | null
  is_active: boolean
  is_admin: boolean
  is_verified: boolean
  role_id?: number | null
  created_at: string
}

/**
 * Shape returned by GET /auth/me. This is the authoritative source for the
 * current user's identity and permissions — permissions are no longer carried
 * in the JWT, so never decode the token for them.
 */
export interface CurrentUser extends User {
  role: string | null
  is_superuser: boolean
  permissions: string[]
}

export interface Role {
  id: number
  name: string
  description?: string | null
  is_active: boolean
  is_system_role: boolean
  created_at: string
  updated_at: string
}

export interface Permission {
  id: number
  name: string
  description?: string | null
  resource: string
  action: string
  created_at: string
  updated_at: string
}

export interface RoleWithPermissions extends Role {
  permissions: Permission[]
}

export interface Blog {
  id: number
  title: string
  slug: string
  content: string
  excerpt?: string | null
  featured_image?: string | null
  meta_title?: string | null
  meta_description?: string | null
  tags?: string | null
  author_id?: number
  published_at?: string | null
  status: 'draft' | 'published' | 'archived'
  is_featured: boolean
  views_count: number
  created_at: string
  updated_at?: string
}

export interface Coupon {
  id: number
  code: string
  coupon_type: 'percentage' | 'fixed_amount' | 'free_shipping'
  discount_value: number
  is_active: boolean
  usage_count: number
  created_at: string
}

export interface DeliveryPincode {
  id: number
  pincode: string
  city: string
  state: string
  country: string
  region?: string | null
  is_active: boolean
  is_cod_available: boolean
  estimated_delivery_days: number
  delivery_charge: number
  free_delivery_threshold?: number | null
  notes?: string | null
  created_at: string
  updated_at: string
}

export interface DeliveryPincodeCreatePayload {
  pincode: string
  city: string
  state: string
  country?: string
  region?: string | null
  is_active?: boolean
  is_cod_available?: boolean
  estimated_delivery_days?: number
  delivery_charge?: number
  free_delivery_threshold?: number | null
  notes?: string | null
}

// pincode itself cannot be changed on update
export type DeliveryPincodeUpdatePayload = Partial<Omit<DeliveryPincodeCreatePayload, 'pincode'>>

export interface EmailTemplate {
  id: number
  template_key: string
  name: string
  description?: string | null
  subject: string
  body_html: string
  is_active: boolean
  created_at: string
  updated_at: string
}
