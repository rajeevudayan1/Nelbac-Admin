import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../../shared/components/PageHeader'
import { useToast } from '../../../shared/components/ToastProvider'
import { uploadBlogImage } from '../../../services/api/blogs.api'
import { listCategories } from '../../../services/api/categories.api'
import { createProduct, getProduct, patchProduct, type ProductPayload } from '../../../services/api/products.api'
import type { Product } from '../../../shared/types/api'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'

const initialForm = {
  name: '',
  tagline: '',
  category_label: '',
  description: '',
  description_long: '',
  short_description: '',
  sku: '',
  price: 0,
  price_currency: 'INR',
  compare_price: '',
  stock_quantity: 0,
  estimated_delivery: '',
  media_video_url: '',
  media_video_type: '',
  media_video_provider: 'upload',
  media_gallery_json: '[]',
  highlights_json: '[]',
  features_summary_json: '[]',
  features_detailed_json: '[]',
  specifications_overview_json: '{}',
  specifications_technical_json: '[]',
  seo_meta_title: '',
  seo_meta_description: '',
  seo_keywords_json: '[]',
  category_id: '',
  brand: '',
  status: 'active' as Product['status'],
  is_featured: false,
  cost_price: '',
  barcode: '',
  low_stock_threshold: 10,
  weight: '',
  dimensions: '',
}

type ProductFormState = typeof initialForm
type HighlightItem = { label: string; value: string; icon?: string }
type FeatureDetailedItem = { title: string; subtitle?: string; description: string; image?: string }
type SpecificationTechnicalItem = { label: string; value: string; icon?: string }
type SpecificationOverviewItem = { key: string; value: string }

const IMAGE_UPLOAD_MAX_SIZE_BYTES = 2 * 1024 * 1024
const IMAGE_UPLOAD_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function toPrettyJson(value: unknown, fallback: string) {
  if (value === undefined || value === null) {
    return fallback
  }

  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return fallback
  }
}

function toFormState(product?: Product | null): ProductFormState {
  if (!product) {
    return initialForm
  }

  return {
    name: product.name ?? '',
    tagline: product.tagline ?? '',
    category_label: product.category_label ?? '',
    description: product.description ?? '',
    description_long: product.description_long ?? '',
    short_description: product.short_description ?? '',
    sku: product.sku ?? '',
    price: product.price ?? 0,
    price_currency: product.price_currency ?? 'INR',
    compare_price: product.compare_price === null || product.compare_price === undefined ? '' : String(product.compare_price),
    stock_quantity: product.stock_quantity ?? 0,
    estimated_delivery: product.estimated_delivery ?? '',
    media_video_url: product.media_video_url ?? '',
    media_video_type: product.media_video_type ?? '',
    media_video_provider: 'upload',
    media_gallery_json: toPrettyJson(product.media_gallery, '[]'),
    highlights_json: toPrettyJson(product.highlights, '[]'),
    features_summary_json: toPrettyJson(product.features_summary, '[]'),
    features_detailed_json: toPrettyJson(product.features_detailed, '[]'),
    specifications_overview_json: toPrettyJson(product.specifications_overview, '{}'),
    specifications_technical_json: toPrettyJson(product.specifications_technical, '[]'),
    seo_meta_title: product.seo_meta_title ?? '',
    seo_meta_description: product.seo_meta_description ?? '',
    seo_keywords_json: toPrettyJson(product.seo_keywords, '[]'),
    category_id: product.category_id === null || product.category_id === undefined ? '' : String(product.category_id),
    brand: product.brand ?? '',
    status: product.status ?? 'active',
    is_featured: product.is_featured ?? false,
    cost_price: product.cost_price === null || product.cost_price === undefined ? '' : String(product.cost_price),
    barcode: product.barcode ?? '',
    low_stock_threshold: product.low_stock_threshold ?? 10,
    weight: product.weight ?? '',
    dimensions: product.dimensions ?? '',
  }
}

function inferVideoType(file: File) {
  if (file.type?.startsWith('video/')) {
    return file.type
  }

  const extension = file.name.split('.').pop()?.toLowerCase()

  if (extension === 'mp4') return 'video/mp4'
  if (extension === 'webm') return 'video/webm'
  if (extension === 'ogg' || extension === 'ogv') return 'video/ogg'
  if (extension === 'mov') return 'video/quicktime'
  if (extension === 'avi') return 'video/x-msvideo'
  if (extension === 'mkv') return 'video/x-matroska'

  return 'video/mp4'
}

function validateImageUploadFile(file: File) {
  if (!IMAGE_UPLOAD_ALLOWED_TYPES.includes(file.type)) {
    return 'Only JPG, PNG, or WEBP images are allowed.'
  }

  if (file.size > IMAGE_UPLOAD_MAX_SIZE_BYTES) {
    return 'Image must be 2MB or smaller.'
  }

  return null
}

const STEPS = [
  'Basic Information',
  'Pricing & Inventory',
  'Shipping & Physical',
  'Media',
  'Features & Highlights',
  'Specifications',
  'SEO',
  'Status & Visibility',
] as const

function ProductFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const isEdit = mode === 'edit'
  const { productId } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const [form, setForm] = useState<ProductFormState>(initialForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [currentStep, setCurrentStep] = useState(0)
  const [isUploadingVideo, setIsUploadingVideo] = useState(false)
  const [isUploadingGallery, setIsUploadingGallery] = useState(false)
  const [uploadingFeatureImageIndex, setUploadingFeatureImageIndex] = useState<number | null>(null)
  const [specificationsOverviewItems, setSpecificationsOverviewItemsState] = useState<SpecificationOverviewItem[]>([])
  const [seoKeywordInput, setSeoKeywordInput] = useState('')
  const [createdProductId, setCreatedProductId] = useState<number | null>(null)
  const shouldRedirectRef = useRef(false)
  const pendingStepRef = useRef<number | null>(null)

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: listCategories,
  })

  const parsedProductId = Number(productId)
  const validProductId = Number.isFinite(parsedProductId) && parsedProductId > 0 ? parsedProductId : null

  const productQuery = useQuery({
    queryKey: ['product-detail', validProductId],
    queryFn: () => getProduct(validProductId as number),
    enabled: isEdit && validProductId !== null,
  })

  useEffect(() => {
    if (isEdit && productQuery.data) {
      setForm(toFormState(productQuery.data))
      const overviewItems = Object.entries(productQuery.data.specifications_overview ?? {}).map(([key, value]) => ({
        key,
        value: typeof value === 'string' ? value : String(value ?? ''),
      }))
      setSpecificationsOverviewItemsState(overviewItems)
      return
    }

    if (!isEdit) {
      setSpecificationsOverviewItemsState([])
    }
  }, [isEdit, productQuery.data])

  const createMutation = useMutation({
    mutationFn: createProduct,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['products'] })
      const newId = data?.id ?? null
      if (newId) {
        setCreatedProductId(newId)
      }
      showToast('Product saved successfully.')
      if (shouldRedirectRef.current) {
        shouldRedirectRef.current = false
        navigate('/products')
      } else if (pendingStepRef.current !== null) {
        setCurrentStep(pendingStepRef.current)
        pendingStepRef.current = null
      }
    },
    onError: (error) => {
      shouldRedirectRef.current = false
      pendingStepRef.current = null
      showToast(getApiErrorMessage(error, 'Failed to save product.'), 'error')
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<ProductPayload> }) => patchProduct(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] })
      queryClient.invalidateQueries({ queryKey: ['product-detail', validProductId ?? createdProductId] })
      showToast('Product saved successfully.')
      if (shouldRedirectRef.current) {
        shouldRedirectRef.current = false
        navigate('/products')
      } else if (pendingStepRef.current !== null) {
        setCurrentStep(pendingStepRef.current)
        pendingStepRef.current = null
      }
    },
    onError: (error) => {
      shouldRedirectRef.current = false
      pendingStepRef.current = null
      showToast(getApiErrorMessage(error, 'Failed to save product.'), 'error')
    },
  })

  const getMediaGalleryUrls = () => {
    try {
      const parsed = JSON.parse(form.media_gallery_json)
      if (!Array.isArray(parsed)) {
        return [] as string[]
      }

      return parsed.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    } catch {
      return [] as string[]
    }
  }

  const setMediaGalleryUrls = (urls: string[]) => {
    setForm((previous) => ({ ...previous, media_gallery_json: JSON.stringify(urls, null, 2) }))
    setErrors((previous) => ({ ...previous, media_gallery_json: '' }))
  }

  const handleVideoUpload = async (file: File | undefined) => {
    if (!file) {
      return
    }

    setIsUploadingVideo(true)

    try {
      const uploadedUrl = await uploadBlogImage(file)
      setForm((previous) => ({
        ...previous,
        media_video_url: uploadedUrl,
        media_video_type: inferVideoType(file),
        media_video_provider: previous.media_video_provider || 'upload',
      }))
      showToast('Video uploaded successfully.')
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Failed to upload video file.'), 'error')
    } finally {
      setIsUploadingVideo(false)
    }
  }

  const handleGalleryUpload = async (files: FileList | null | undefined) => {
    if (!files?.length) {
      return
    }

    setIsUploadingGallery(true)

    try {
      const existingUrls = getMediaGalleryUrls()
      const uploadedUrls: string[] = []

      for (const file of Array.from(files)) {
        const validationError = validateImageUploadFile(file)
        if (validationError) {
          showToast(`${file.name}: ${validationError}`, 'error')
          continue
        }

        const uploadedUrl = await uploadBlogImage(file)
        uploadedUrls.push(uploadedUrl)
      }

      if (uploadedUrls.length > 0) {
        setMediaGalleryUrls([...existingUrls, ...uploadedUrls])
        showToast(`${uploadedUrls.length} media file${uploadedUrls.length > 1 ? 's' : ''} uploaded successfully.`)
      }
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Failed to upload media files.'), 'error')
    } finally {
      setIsUploadingGallery(false)
    }
  }

  const removeGalleryItem = (indexToRemove: number) => {
    const urls = getMediaGalleryUrls()
    setMediaGalleryUrls(urls.filter((_, index) => index !== indexToRemove))
  }

  const getHighlights = () => {
    try {
      const parsed = JSON.parse(form.highlights_json)
      if (!Array.isArray(parsed)) {
        return [] as HighlightItem[]
      }

      return parsed.map((item) => ({
        label: typeof item?.label === 'string' ? item.label : '',
        value: typeof item?.value === 'string' ? item.value : '',
        icon: typeof item?.icon === 'string' ? item.icon : '',
      }))
    } catch {
      return [] as HighlightItem[]
    }
  }

  const setHighlights = (items: HighlightItem[]) => {
    setForm((previous) => ({ ...previous, highlights_json: JSON.stringify(items, null, 2) }))
    setErrors((previous) => ({ ...previous, highlights_json: '' }))
  }

  const getFeaturesSummary = () => {
    try {
      const parsed = JSON.parse(form.features_summary_json)
      if (!Array.isArray(parsed)) {
        return [] as string[]
      }

      return parsed.map((item) => (typeof item === 'string' ? item : '')).filter((item) => item !== null)
    } catch {
      return [] as string[]
    }
  }

  const setFeaturesSummary = (items: string[]) => {
    setForm((previous) => ({ ...previous, features_summary_json: JSON.stringify(items, null, 2) }))
    setErrors((previous) => ({ ...previous, features_summary_json: '' }))
  }

  const getFeaturesDetailed = () => {
    try {
      const parsed = JSON.parse(form.features_detailed_json)
      if (!Array.isArray(parsed)) {
        return [] as FeatureDetailedItem[]
      }

      return parsed.map((item) => ({
        title: typeof item?.title === 'string' ? item.title : '',
        subtitle: typeof item?.subtitle === 'string' ? item.subtitle : '',
        description: typeof item?.description === 'string' ? item.description : '',
        image: typeof item?.image === 'string' ? item.image : '',
      }))
    } catch {
      return [] as FeatureDetailedItem[]
    }
  }

  const setFeaturesDetailed = (items: FeatureDetailedItem[]) => {
    setForm((previous) => ({ ...previous, features_detailed_json: JSON.stringify(items, null, 2) }))
    setErrors((previous) => ({ ...previous, features_detailed_json: '' }))
  }

  const handleFeatureDetailedImageUpload = async (index: number, file: File | undefined) => {
    if (!file) {
      return
    }

    const validationError = validateImageUploadFile(file)
    if (validationError) {
      showToast(validationError, 'error')
      return
    }

    setUploadingFeatureImageIndex(index)

    try {
      const uploadedUrl = await uploadBlogImage(file)
      const currentFeatures = getFeaturesDetailed()

      if (!currentFeatures[index]) {
        return
      }

      const next = [...currentFeatures]
      next[index] = { ...next[index], image: uploadedUrl }
      setFeaturesDetailed(next)
      showToast('Feature image uploaded successfully.')
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Failed to upload feature image.'), 'error')
    } finally {
      setUploadingFeatureImageIndex(null)
    }
  }

  const setSpecificationsOverviewItems = (items: SpecificationOverviewItem[]) => {
    setSpecificationsOverviewItemsState(items)

    const overviewObject = items.reduce<Record<string, string>>((accumulator, item) => {
      const key = item.key.trim()
      if (!key) {
        return accumulator
      }

      accumulator[key] = item.value
      return accumulator
    }, {})

    setForm((previous) => ({ ...previous, specifications_overview_json: JSON.stringify(overviewObject, null, 2) }))
    setErrors((previous) => ({ ...previous, specifications_overview_json: '' }))
  }

  const getSpecificationsTechnicalItems = () => {
    try {
      const parsed = JSON.parse(form.specifications_technical_json)
      if (!Array.isArray(parsed)) {
        return [] as SpecificationTechnicalItem[]
      }

      return parsed.map((item) => ({
        label: typeof item?.label === 'string' ? item.label : '',
        value: typeof item?.value === 'string' ? item.value : '',
        icon: typeof item?.icon === 'string' ? item.icon : '',
      }))
    } catch {
      return [] as SpecificationTechnicalItem[]
    }
  }

  const setSpecificationsTechnicalItems = (items: SpecificationTechnicalItem[]) => {
    setForm((previous) => ({ ...previous, specifications_technical_json: JSON.stringify(items, null, 2) }))
    setErrors((previous) => ({ ...previous, specifications_technical_json: '' }))
  }

  const getSeoKeywords = () => {
    try {
      const parsed = JSON.parse(form.seo_keywords_json)

      if (!Array.isArray(parsed)) {
        return [] as string[]
      }

      return parsed.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
    } catch {
      return [] as string[]
    }
  }

  const setSeoKeywords = (items: string[]) => {
    const normalized = Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)))
    setForm((previous) => ({ ...previous, seo_keywords_json: JSON.stringify(normalized, null, 2) }))
    setErrors((previous) => ({ ...previous, seo_keywords_json: '' }))
  }

  const addSeoKeywordsFromInput = () => {
    const raw = seoKeywordInput.trim()
    if (!raw) {
      return
    }

    const nextKeywords = raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)

    if (nextKeywords.length === 0) {
      return
    }

    setSeoKeywords([...getSeoKeywords(), ...nextKeywords])
    setSeoKeywordInput('')
  }

  const handleSeoKeywordKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      addSeoKeywordsFromInput()
    }
  }

  const parseArrayField = <T,>(value: string, key: string, nextErrors: Record<string, string>) => {
    if (!value.trim()) return undefined
    try {
      const parsed = JSON.parse(value)
      if (!Array.isArray(parsed)) { nextErrors[key] = 'Must be a valid JSON array.'; return undefined }
      return parsed as T[]
    } catch { nextErrors[key] = 'Must be valid JSON.'; return undefined }
  }

  const parseObjectField = <T extends object>(value: string, key: string, nextErrors: Record<string, string>) => {
    if (!value.trim()) return undefined
    try {
      const parsed = JSON.parse(value)
      if (Array.isArray(parsed) || typeof parsed !== 'object' || parsed === null) { nextErrors[key] = 'Must be a valid JSON object.'; return undefined }
      return parsed as T
    } catch { nextErrors[key] = 'Must be valid JSON.'; return undefined }
  }

  const buildStepPayload = (step: number): Partial<ProductPayload> | null => {
    const nextErrors: Record<string, string> = {}

    let payload: Partial<ProductPayload> = {}

    switch (step) {
      case 0: {
        if (form.name.trim().length < 2) nextErrors.name = 'Name must be at least 2 characters.'
        if (form.sku.trim().length < 2) nextErrors.sku = 'SKU must be at least 2 characters.'
        payload = {
          name: form.name.trim(),
          sku: form.sku.trim(),
          tagline: form.tagline.trim() || null,
          category_label: form.category_label.trim() || null,
          category_id: form.category_id.trim() ? Number(form.category_id) : null,
          brand: form.brand.trim() || null,
          short_description: form.short_description.trim() || null,
          description_long: form.description_long.trim() || null,
        }
        break
      }
      case 1: {
        if (form.price <= 0) nextErrors.price = 'Price must be greater than 0.'
        if (form.stock_quantity < 0) nextErrors.stock_quantity = 'Stock cannot be negative.'
        if (form.low_stock_threshold < 0) nextErrors.low_stock_threshold = 'Low stock threshold cannot be negative.'
        payload = {
          price: Number(form.price),
          price_currency: form.price_currency.trim() || null,
          compare_price: form.compare_price.trim() ? Number(form.compare_price) : null,
          stock_quantity: Number(form.stock_quantity),
          cost_price: form.cost_price.trim() ? Number(form.cost_price) : null,
          barcode: form.barcode.trim() || null,
          low_stock_threshold: Number(form.low_stock_threshold),
        }
        break
      }
      case 2: {
        payload = {
          estimated_delivery: form.estimated_delivery.trim() || null,
          weight: form.weight.trim() || null,
          dimensions: form.dimensions.trim() || null,
        }
        break
      }
      case 3: {
        const media_gallery = parseArrayField<string>(form.media_gallery_json, 'media_gallery_json', nextErrors)
        payload = {
          media_video_url: form.media_video_url.trim() || null,
          media_video_type: form.media_video_type.trim() || null,
          media_video_provider: 'upload',
          media_gallery,
        }
        break
      }
      case 4: {
        const highlights = parseArrayField<{ label: string; value: string; icon?: string }>(form.highlights_json, 'highlights_json', nextErrors)
        const features_summary = parseArrayField<string>(form.features_summary_json, 'features_summary_json', nextErrors)
        const features_detailed = parseArrayField<{ title: string; subtitle?: string; description: string; image?: string }>(form.features_detailed_json, 'features_detailed_json', nextErrors)
        payload = { highlights, features_summary, features_detailed }
        break
      }
      case 5: {
        const specifications_overview = parseObjectField<Record<string, string>>(form.specifications_overview_json, 'specifications_overview_json', nextErrors)
        const specifications_technical = parseArrayField<{ label: string; value: string; icon?: string }>(form.specifications_technical_json, 'specifications_technical_json', nextErrors)
        payload = { specifications_overview, specifications_technical }
        break
      }
      case 6: {
        const seo_keywords = parseArrayField<string>(form.seo_keywords_json, 'seo_keywords_json', nextErrors)
        payload = {
          seo_meta_title: form.seo_meta_title.trim() || null,
          seo_meta_description: form.seo_meta_description.trim() || null,
          seo_keywords,
        }
        break
      }
      case 7: {
        payload = {
          status: form.status,
          is_featured: form.is_featured,
        }
        break
      }
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      showToast('Please fix form errors before submitting.', 'error')
      return null
    }

    return payload
  }

  const buildFullPayload = (): ProductPayload | null => {
    const nextErrors: Record<string, string> = {}

    if (form.name.trim().length < 2) nextErrors.name = 'Name must be at least 2 characters.'
    if (form.sku.trim().length < 2) nextErrors.sku = 'SKU must be at least 2 characters.'
    if (form.price <= 0) nextErrors.price = 'Price must be greater than 0.'
    if (form.stock_quantity < 0) nextErrors.stock_quantity = 'Stock cannot be negative.'
    if (form.low_stock_threshold < 0) nextErrors.low_stock_threshold = 'Low stock threshold cannot be negative.'

    const media_gallery = parseArrayField<string>(form.media_gallery_json, 'media_gallery_json', nextErrors)
    const highlights = parseArrayField<{ label: string; value: string; icon?: string }>(form.highlights_json, 'highlights_json', nextErrors)
    const features_summary = parseArrayField<string>(form.features_summary_json, 'features_summary_json', nextErrors)
    const features_detailed = parseArrayField<{ title: string; subtitle?: string; description: string; image?: string }>(form.features_detailed_json, 'features_detailed_json', nextErrors)
    const specifications_overview = parseObjectField<Record<string, string>>(form.specifications_overview_json, 'specifications_overview_json', nextErrors)
    const specifications_technical = parseArrayField<{ label: string; value: string; icon?: string }>(form.specifications_technical_json, 'specifications_technical_json', nextErrors)
    const seo_keywords = parseArrayField<string>(form.seo_keywords_json, 'seo_keywords_json', nextErrors)

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      showToast('Please fix form errors before submitting.', 'error')
      return null
    }

    return {
      name: form.name.trim(),
      tagline: form.tagline.trim() || null,
      category_label: form.category_label.trim() || null,
      description: form.description.trim() || null,
      description_long: form.description_long.trim() || null,
      short_description: form.short_description.trim() || null,
      price: Number(form.price),
      price_currency: form.price_currency.trim() || null,
      compare_price: form.compare_price.trim() ? Number(form.compare_price) : null,
      sku: form.sku.trim(),
      stock_quantity: Number(form.stock_quantity),
      estimated_delivery: form.estimated_delivery.trim() || null,
      media_video_url: form.media_video_url.trim() || null,
      media_video_type: form.media_video_type.trim() || null,
      media_video_provider: 'upload',
      media_gallery,
      highlights,
      features_summary,
      features_detailed,
      specifications_overview,
      specifications_technical,
      seo_meta_title: form.seo_meta_title.trim() || null,
      seo_meta_description: form.seo_meta_description.trim() || null,
      seo_keywords,
      category_id: form.category_id.trim() ? Number(form.category_id) : null,
      brand: form.brand.trim() || null,
      status: form.status,
      is_featured: form.is_featured,
      cost_price: form.cost_price.trim() ? Number(form.cost_price) : null,
      barcode: form.barcode.trim() || null,
      low_stock_threshold: Number(form.low_stock_threshold),
      weight: form.weight.trim() || null,
      dimensions: form.dimensions.trim() || null,
    }
  }

  const saveProduct = (options?: { redirect?: boolean; nextStep?: number }) => {
    const editId = validProductId ?? createdProductId
    const isNewProduct = !isEdit && !editId

    if (isNewProduct) {
      // First save in create mode: POST the full payload
      const payload = buildFullPayload()
      if (!payload) return
      shouldRedirectRef.current = options?.redirect ?? false
      pendingStepRef.current = options?.nextStep ?? null
      createMutation.mutate(payload)
    } else {
      // Existing product: PATCH only the current step's fields
      const stepPayload = buildStepPayload(currentStep)
      if (!stepPayload) return
      if (!editId) { showToast('Invalid product id.', 'error'); return }
      shouldRedirectRef.current = options?.redirect ?? false
      pendingStepRef.current = options?.nextStep ?? null
      updateMutation.mutate({ id: editId, payload: stepPayload })
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    saveProduct({ redirect: true })
  }

  const isSubmitting = createMutation.isPending || updateMutation.isPending
  const mediaGalleryUrls = getMediaGalleryUrls()
  const highlights = getHighlights()
  const featuresSummary = getFeaturesSummary()
  const featuresDetailed = getFeaturesDetailed()
  const specificationsTechnicalItems = getSpecificationsTechnicalItems()
  const seoKeywords = getSeoKeywords()

  if (isEdit && validProductId === null) {
    return (
      <section className="page-section">
        <PageHeader title="Edit Product" description="Invalid product identifier." />
      </section>
    )
  }

  if (isEdit && productQuery.isLoading) {
    return (
      <section className="page-section">
        <PageHeader title="Edit Product" description="Loading product details..." />
      </section>
    )
  }

  return (
    <section className="page-section">
      <PageHeader
        title={isEdit ? 'Edit Product' : 'Create Product'}
        description={isEdit ? 'Update product details with full API schema support.' : 'Add a new product with full API schema support.'}
      />

      <div className="list-controls">
        <button type="button" className="ghost-btn" onClick={() => navigate('/products')}>
          Back to Products
        </button>
      </div>

      <form className="product-form" onSubmit={handleSubmit}>
        {/* ── Step Indicator ── */}
        <div className="step-indicator">
          {STEPS.map((label, index) => (
            <button
              key={label}
              type="button"
              className={`step-dot${index === currentStep ? ' active' : ''}${index < currentStep ? ' completed' : ''}`}
              onClick={() => setCurrentStep(index)}
              title={label}
            >
              <span className="step-number">{index < currentStep ? '✓' : index + 1}</span>
              <span className="step-label">{label}</span>
            </button>
          ))}
        </div>

        {/* ── Step 1: Basic Information ── */}
        {currentStep === 0 && <fieldset className="form-section">
          <legend>Basic Information</legend>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="pf-name">Name *</label>
              <input
                id="pf-name"
                type="text"
                placeholder="Product name"
                value={form.name}
                className={errors.name ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((p) => ({ ...p, name: event.target.value }))
                  setErrors((p) => ({ ...p, name: '' }))
                }}
                required
              />
              {errors.name ? <span className="field-error">{errors.name}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="pf-sku">SKU *</label>
              <input
                id="pf-sku"
                type="text"
                placeholder="e.g. NBGATV3-2"
                value={form.sku}
                className={errors.sku ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((p) => ({ ...p, sku: event.target.value }))
                  setErrors((p) => ({ ...p, sku: '' }))
                }}
                required
              />
              {errors.sku ? <span className="field-error">{errors.sku}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="pf-tagline">Tagline</label>
              <input
                id="pf-tagline"
                type="text"
                placeholder="Short tagline"
                value={form.tagline}
                onChange={(event) => setForm((p) => ({ ...p, tagline: event.target.value }))}
              />
            </div>

            <div className="form-field">
              <label htmlFor="pf-category-label">Category Label</label>
              <input
                id="pf-category-label"
                type="text"
                placeholder="e.g. Controller"
                value={form.category_label}
                onChange={(event) => setForm((p) => ({ ...p, category_label: event.target.value }))}
              />
            </div>

            <div className="form-field">
              <label htmlFor="pf-category-id">Category</label>
              <select
                id="pf-category-id"
                value={form.category_id}
                onChange={(event) => setForm((p) => ({ ...p, category_id: event.target.value }))}
              >
                <option value="">Select category</option>
                {(categoriesQuery.data ?? []).map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="pf-brand">Brand</label>
              <input
                id="pf-brand"
                type="text"
                placeholder="Brand name"
                value={form.brand}
                onChange={(event) => setForm((p) => ({ ...p, brand: event.target.value }))}
              />
            </div>

            <div className="form-field span-full">
              <label htmlFor="pf-short-desc">Short Description</label>
              <textarea
                id="pf-short-desc"
                rows={2}
                placeholder="Brief product summary"
                value={form.short_description}
                onChange={(event) => setForm((p) => ({ ...p, short_description: event.target.value }))}
              />
            </div>

            <div className="form-field span-full">
              <label htmlFor="pf-long-desc">Long Description</label>
              <textarea
                id="pf-long-desc"
                rows={5}
                placeholder="Detailed product description"
                value={form.description_long}
                onChange={(event) => setForm((p) => ({ ...p, description_long: event.target.value }))}
              />
            </div>
          </div>
        </fieldset>}

        {/* ── Step 2: Pricing & Inventory ── */}
        {currentStep === 1 && <fieldset className="form-section">
          <legend>Pricing & Inventory</legend>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="pf-price">Price *</label>
              <input
                id="pf-price"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={form.price}
                className={errors.price ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((p) => ({ ...p, price: Number(event.target.value) }))
                  setErrors((p) => ({ ...p, price: '' }))
                }}
                required
              />
              {errors.price ? <span className="field-error">{errors.price}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="pf-currency">Currency</label>
              <input
                id="pf-currency"
                type="text"
                placeholder="INR"
                value={form.price_currency}
                onChange={(event) => setForm((p) => ({ ...p, price_currency: event.target.value }))}
              />
            </div>

            <div className="form-field">
              <label htmlFor="pf-compare">Compare Price</label>
              <input
                id="pf-compare"
                type="number"
                min="0"
                step="0.01"
                placeholder="Original price"
                value={form.compare_price}
                onChange={(event) => setForm((p) => ({ ...p, compare_price: event.target.value }))}
              />
            </div>

            <div className="form-field">
              <label htmlFor="pf-cost">Cost Price</label>
              <input
                id="pf-cost"
                type="number"
                min="0"
                step="0.01"
                placeholder="Internal cost"
                value={form.cost_price}
                onChange={(event) => setForm((p) => ({ ...p, cost_price: event.target.value }))}
              />
            </div>

            <div className="form-field">
              <label htmlFor="pf-stock">Stock Quantity *</label>
              <input
                id="pf-stock"
                type="number"
                min="0"
                placeholder="0"
                value={form.stock_quantity}
                className={errors.stock_quantity ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((p) => ({ ...p, stock_quantity: Number(event.target.value) }))
                  setErrors((p) => ({ ...p, stock_quantity: '' }))
                }}
                required
              />
              {errors.stock_quantity ? <span className="field-error">{errors.stock_quantity}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="pf-low-stock">Low Stock Threshold</label>
              <input
                id="pf-low-stock"
                type="number"
                min="0"
                placeholder="10"
                value={form.low_stock_threshold}
                className={errors.low_stock_threshold ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((p) => ({ ...p, low_stock_threshold: Number(event.target.value) }))
                  setErrors((p) => ({ ...p, low_stock_threshold: '' }))
                }}
              />
              {errors.low_stock_threshold ? <span className="field-error">{errors.low_stock_threshold}</span> : null}
            </div>

            <div className="form-field">
              <label htmlFor="pf-barcode">Barcode</label>
              <input
                id="pf-barcode"
                type="text"
                placeholder="UPC / EAN"
                value={form.barcode}
                onChange={(event) => setForm((p) => ({ ...p, barcode: event.target.value }))}
              />
            </div>

            <div className="form-field">
              <label htmlFor="pf-delivery">Estimated Delivery</label>
              <input
                id="pf-delivery"
                type="text"
                placeholder="e.g. 5-7 business days"
                value={form.estimated_delivery}
                onChange={(event) => setForm((p) => ({ ...p, estimated_delivery: event.target.value }))}
              />
            </div>
          </div>
        </fieldset>}

        {/* ── Step 3: Shipping & Physical ── */}
        {currentStep === 2 && <fieldset className="form-section">
          <legend>Shipping & Physical</legend>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="pf-weight">Weight</label>
              <input
                id="pf-weight"
                type="text"
                placeholder="e.g. 320g"
                value={form.weight}
                onChange={(event) => setForm((p) => ({ ...p, weight: event.target.value }))}
              />
            </div>

            <div className="form-field">
              <label htmlFor="pf-dimensions">Dimensions</label>
              <input
                id="pf-dimensions"
                type="text"
                placeholder="e.g. 160×100×45 mm"
                value={form.dimensions}
                onChange={(event) => setForm((p) => ({ ...p, dimensions: event.target.value }))}
              />
            </div>
          </div>
        </fieldset>}

        {/* ── Step 4: Media ── */}
        {currentStep === 3 && <fieldset className="form-section">
          <legend>Media</legend>
          <div className="form-grid">
            <div className="form-field span-full">
              <label htmlFor="pf-video-upload">Video Upload</label>
              <input
                id="pf-video-upload"
                type="file"
                accept="video/*"
                onChange={(event) => handleVideoUpload(event.target.files?.[0])}
                disabled={isUploadingVideo}
              />
              {isUploadingVideo ? <span className="muted-text">Uploading video...</span> : null}
              {form.media_video_url ? (
                <div className="media-preview-card">
                  <video src={form.media_video_url} controls preload="metadata" />
                  <div className="media-preview-meta">
                    <strong>Uploaded video</strong>
                    <span>{form.media_video_url}</span>
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={() => setForm((p) => ({ ...p, media_video_url: '', media_video_type: '' }))}
                    >
                      Remove video
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="form-field span-full">
              <label htmlFor="pf-gallery-upload">Gallery Upload</label>
              <input
                id="pf-gallery-upload"
                type="file"
                accept="image/*"
                multiple
                onChange={(event) => handleGalleryUpload(event.target.files)}
                disabled={isUploadingGallery}
              />
              <span className="muted-text">Allowed: JPG, PNG, WEBP • Max 2MB per image</span>
              {isUploadingGallery ? <span className="muted-text">Uploading media files...</span> : null}
              {errors.media_gallery_json ? <span className="field-error">{errors.media_gallery_json}</span> : null}

              {mediaGalleryUrls.length > 0 ? (
                <div className="media-gallery-grid">
                  {mediaGalleryUrls.map((url, index) => (
                    <div key={`${url}-${index}`} className="media-gallery-item">
                      <img src={url} alt={`Gallery media ${index + 1}`} />
                      <button type="button" className="ghost-btn" onClick={() => removeGalleryItem(index)}>
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </fieldset>}

        {/* ── Step 5: Features & Highlights ── */}
        {currentStep === 4 && <fieldset className="form-section">
          <legend>Features & Highlights</legend>
          <div className="form-grid">
            <div className="form-field span-full">
              <label>Highlights</label>
              <div className="array-builder array-section">
                {highlights.map((item, index) => (
                  <div key={`highlight-${index}`} className="array-item-card">
                    <div className="array-item-head">
                      <strong>Highlight {index + 1}</strong>
                    </div>
                    <div className="array-item-grid">
                      <input
                        type="text"
                        placeholder="Label"
                        value={item.label}
                        onChange={(event) => {
                          const next = [...highlights]
                          next[index] = { ...next[index], label: event.target.value }
                          setHighlights(next)
                        }}
                      />
                      <input
                        type="text"
                        placeholder="Value"
                        value={item.value}
                        onChange={(event) => {
                          const next = [...highlights]
                          next[index] = { ...next[index], value: event.target.value }
                          setHighlights(next)
                        }}
                      />
                      <input
                        type="text"
                        placeholder="Icon (optional)"
                        value={item.icon ?? ''}
                        onChange={(event) => {
                          const next = [...highlights]
                          next[index] = { ...next[index], icon: event.target.value }
                          setHighlights(next)
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={() => setHighlights(highlights.filter((_, itemIndex) => itemIndex !== index))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="ghost-btn array-add-btn"
                  onClick={() => setHighlights([...highlights, { label: '', value: '', icon: '' }])}
                >
                  + Add Highlight
                </button>
              </div>
              {errors.highlights_json ? <span className="field-error">{errors.highlights_json}</span> : null}
            </div>

            <div className="form-field span-full">
              <label>Features Summary</label>
              <div className="array-builder array-section">
                {featuresSummary.map((item, index) => (
                  <div key={`feature-summary-${index}`} className="array-item-card array-item-row">
                    <input
                      type="text"
                      placeholder="Feature summary item"
                      value={item}
                      onChange={(event) => {
                        const next = [...featuresSummary]
                        next[index] = event.target.value
                        setFeaturesSummary(next)
                      }}
                    />
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={() => setFeaturesSummary(featuresSummary.filter((_, itemIndex) => itemIndex !== index))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="ghost-btn array-add-btn"
                  onClick={() => setFeaturesSummary([...featuresSummary, ''])}
                >
                  + Add Summary Item
                </button>
              </div>
              {errors.features_summary_json ? <span className="field-error">{errors.features_summary_json}</span> : null}
            </div>

            <div className="form-field span-full">
              <label>Features Detailed</label>
              <div className="array-builder array-section">
                {featuresDetailed.map((item, index) => (
                  <div key={`feature-detailed-${index}`} className="array-item-card">
                    <div className="array-item-head">
                      <strong>Detailed Feature {index + 1}</strong>
                      <button
                        type="button"
                        className="ghost-btn"
                        onClick={() => setFeaturesDetailed(featuresDetailed.filter((_, itemIndex) => itemIndex !== index))}
                      >
                        Remove
                      </button>
                    </div>

                    <div className="feature-detail-layout">
                      <div className="feature-detail-image">
                        {item.image ? (
                          <div className="feature-image-thumb">
                            <img src={item.image} alt={`Feature ${index + 1}`} />
                            <button
                              type="button"
                              className="feature-image-remove"
                              title="Remove image"
                              onClick={() => {
                                const next = [...featuresDetailed]
                                next[index] = { ...next[index], image: '' }
                                setFeaturesDetailed(next)
                              }}
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <label className="feature-image-upload-label">
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(event) => handleFeatureDetailedImageUpload(index, event.target.files?.[0])}
                              disabled={uploadingFeatureImageIndex === index}
                            />
                            {uploadingFeatureImageIndex === index ? 'Uploading…' : '+ Image'}
                          </label>
                        )}
                        <span className="muted-text" style={{ fontSize: '0.7rem' }}>JPG / PNG / WEBP<br />Max 2 MB</span>
                      </div>

                      <div className="feature-detail-fields">
                        <input
                          type="text"
                          placeholder="Title"
                          value={item.title}
                          onChange={(event) => {
                            const next = [...featuresDetailed]
                            next[index] = { ...next[index], title: event.target.value }
                            setFeaturesDetailed(next)
                          }}
                        />
                        <input
                          type="text"
                          placeholder="Subtitle (optional)"
                          value={item.subtitle ?? ''}
                          onChange={(event) => {
                            const next = [...featuresDetailed]
                            next[index] = { ...next[index], subtitle: event.target.value }
                            setFeaturesDetailed(next)
                          }}
                        />
                        <textarea
                          rows={3}
                          placeholder="Description"
                          value={item.description}
                          onChange={(event) => {
                            const next = [...featuresDetailed]
                            next[index] = { ...next[index], description: event.target.value }
                            setFeaturesDetailed(next)
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  className="ghost-btn array-add-btn"
                  onClick={() => setFeaturesDetailed([...featuresDetailed, { title: '', subtitle: '', description: '', image: '' }])}
                >
                  + Add Detailed Feature
                </button>
              </div>
              {errors.features_detailed_json ? <span className="field-error">{errors.features_detailed_json}</span> : null}
            </div>
          </div>
        </fieldset>}

        {/* ── Step 6: Specifications ── */}
        {currentStep === 5 && <fieldset className="form-section">
          <legend>Specifications</legend>
          <div className="form-grid">
            <div className="form-field span-full">
              <label>Specifications Overview</label>
              <div className="array-builder array-section">
                {specificationsOverviewItems.map((item, index) => (
                  <div key={`spec-overview-${index}`} className="array-item-card array-item-row">
                    <div className="array-item-grid">
                      <input
                        type="text"
                        placeholder="Key"
                        value={item.key}
                        onChange={(event) => {
                          const next = [...specificationsOverviewItems]
                          next[index] = { ...next[index], key: event.target.value }
                          setSpecificationsOverviewItems(next)
                        }}
                      />
                      <input
                        type="text"
                        placeholder="Value"
                        value={item.value}
                        onChange={(event) => {
                          const next = [...specificationsOverviewItems]
                          next[index] = { ...next[index], value: event.target.value }
                          setSpecificationsOverviewItems(next)
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={() =>
                        setSpecificationsOverviewItems(specificationsOverviewItems.filter((_, itemIndex) => itemIndex !== index))
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="ghost-btn array-add-btn"
                  onClick={() => setSpecificationsOverviewItems([...specificationsOverviewItems, { key: '', value: '' }])}
                >
                  + Add Overview Item
                </button>
              </div>
              {errors.specifications_overview_json ? <span className="field-error">{errors.specifications_overview_json}</span> : null}
            </div>

            <div className="form-field span-full">
              <label>Specifications Technical</label>
              <div className="array-builder array-section">
                {specificationsTechnicalItems.map((item, index) => (
                  <div key={`spec-technical-${index}`} className="array-item-card">
                    <div className="array-item-head">
                      <strong>Technical Spec {index + 1}</strong>
                    </div>
                    <div className="array-item-grid">
                      <input
                        type="text"
                        placeholder="Label"
                        value={item.label}
                        onChange={(event) => {
                          const next = [...specificationsTechnicalItems]
                          next[index] = { ...next[index], label: event.target.value }
                          setSpecificationsTechnicalItems(next)
                        }}
                      />
                      <input
                        type="text"
                        placeholder="Value"
                        value={item.value}
                        onChange={(event) => {
                          const next = [...specificationsTechnicalItems]
                          next[index] = { ...next[index], value: event.target.value }
                          setSpecificationsTechnicalItems(next)
                        }}
                      />
                      <input
                        type="text"
                        placeholder="Icon (optional)"
                        value={item.icon ?? ''}
                        onChange={(event) => {
                          const next = [...specificationsTechnicalItems]
                          next[index] = { ...next[index], icon: event.target.value }
                          setSpecificationsTechnicalItems(next)
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={() =>
                        setSpecificationsTechnicalItems(specificationsTechnicalItems.filter((_, itemIndex) => itemIndex !== index))
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="ghost-btn array-add-btn"
                  onClick={() => setSpecificationsTechnicalItems([...specificationsTechnicalItems, { label: '', value: '', icon: '' }])}
                >
                  + Add Technical Spec
                </button>
              </div>
              {errors.specifications_technical_json ? <span className="field-error">{errors.specifications_technical_json}</span> : null}
            </div>
          </div>
        </fieldset>}

        {/* ── Step 7: SEO ── */}
        {currentStep === 6 && <fieldset className="form-section">
          <legend>SEO</legend>
          <div className="form-grid">
            <div className="form-field span-full">
              <label htmlFor="pf-seo-title">Meta Title</label>
              <input
                id="pf-seo-title"
                type="text"
                placeholder="Page title for search engines"
                value={form.seo_meta_title}
                onChange={(event) => setForm((p) => ({ ...p, seo_meta_title: event.target.value }))}
              />
            </div>

            <div className="form-field span-full">
              <label htmlFor="pf-seo-desc">Meta Description</label>
              <textarea
                id="pf-seo-desc"
                rows={3}
                placeholder="Description shown in search results"
                value={form.seo_meta_description}
                onChange={(event) => setForm((p) => ({ ...p, seo_meta_description: event.target.value }))}
              />
            </div>

            <div className="form-field span-full">
              <label htmlFor="pf-seo-keyword-input">Keywords</label>
              <div className="tag-input-wrap">
                <input
                  id="pf-seo-keyword-input"
                  type="text"
                  placeholder="Type keyword (e.g. design) and press Enter"
                  value={seoKeywordInput}
                  onChange={(event) => setSeoKeywordInput(event.target.value)}
                  onKeyDown={handleSeoKeywordKeyDown}
                />
                <button type="button" className="ghost-btn" onClick={addSeoKeywordsFromInput}>
                  + Add Keyword
                </button>
              </div>

              {seoKeywords.length > 0 ? (
                <div className="tag-chip-list">
                  {seoKeywords.map((keyword) => (
                    <span key={keyword} className="tag-chip">
                      {keyword}
                      <button
                        type="button"
                        className="tag-chip-remove"
                        onClick={() => setSeoKeywords(seoKeywords.filter((item) => item !== keyword))}
                        aria-label={`Remove ${keyword}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}

              {errors.seo_keywords_json ? <span className="field-error">{errors.seo_keywords_json}</span> : null}
            </div>
          </div>
        </fieldset>}

        {/* ── Step 8: Status & Visibility ── */}
        {currentStep === 7 && <fieldset className="form-section">
          <legend>Status & Visibility</legend>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="pf-status">Status</label>
              <select
                id="pf-status"
                value={form.status}
                onChange={(event) => setForm((p) => ({ ...p, status: event.target.value as Product['status'] }))}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="out_of_stock">Out Of Stock</option>
                <option value="discontinued">Discontinued</option>
              </select>
            </div>

            <div className="form-field">
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(event) => setForm((p) => ({ ...p, is_featured: event.target.checked }))}
                />
                Featured Product
              </label>
            </div>
          </div>
        </fieldset>}

        {/* ── Step Navigation ── */}
        <div className="product-form-actions">
          <div className="product-step-nav">
            <button type="button" className="ghost-btn" onClick={() => navigate('/products')}>
              Cancel
            </button>

            {currentStep > 0 && (
              <button type="button" className="ghost-btn" onClick={() => setCurrentStep((s) => s - 1)}>
                Previous
              </button>
            )}

            <button
              type="button"
              className="ghost-btn"
              disabled={isSubmitting}
              onClick={() => saveProduct({ redirect: true })}
            >
              {isSubmitting && shouldRedirectRef.current ? 'Saving...' : 'Save & Exit'}
            </button>

            {currentStep < STEPS.length - 1 && (
              <button
                type="button"
                className="primary-btn"
                disabled={isSubmitting}
                onClick={() => saveProduct({ nextStep: currentStep + 1 })}
              >
                {isSubmitting && !shouldRedirectRef.current ? 'Saving...' : 'Save & Next'}
              </button>
            )}

            {currentStep === STEPS.length - 1 && (
              <button type="submit" className="primary-btn" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : 'Save & Finish'}
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  )
}

export function ProductCreatePage() {
  return <ProductFormPage mode="create" />
}

export function ProductEditPage() {
  return <ProductFormPage mode="edit" />
}
