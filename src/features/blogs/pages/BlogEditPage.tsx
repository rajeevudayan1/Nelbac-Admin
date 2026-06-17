import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { RichTextEditor } from '../components/RichTextEditor'
import { PageHeader } from '../../../shared/components/PageHeader'
import { useToast } from '../../../shared/components/ToastProvider'
import { updateBlog, uploadBlogImage } from '../../../services/api/blogs.api'
import type { Blog } from '../../../shared/types/api'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'
import { apiClient } from '../../../services/http/client'

function getPlainText(html: string) {
  return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

const emptyForm = {
  title: '',
  content: '',
  excerpt: '',
  tags: '',
  meta_title: '',
  meta_description: '',
  featured_image: '',
  is_featured: false,
  status: 'draft' as Blog['status'],
}

async function getBlog(blogId: number) {
  const { data } = await apiClient.get<Blog>(`/api/v1/blogs/admin/${blogId}`)
  return data
}

export function BlogEditPage() {
  const { blogId } = useParams<{ blogId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [featuredImageFile, setFeaturedImageFile] = useState<File | null>(null)
  const [featuredImagePreview, setFeaturedImagePreview] = useState('')
  const [isFormReady, setIsFormReady] = useState(false)

  const { data: blog, isLoading } = useQuery({
    queryKey: ['blog', blogId],
    queryFn: () => getBlog(Number(blogId)),
    enabled: !!blogId,
  })

  useEffect(() => {
    if (blog && !isFormReady) {
      setForm({
        title: blog.title ?? '',
        content: blog.content ?? '',
        excerpt: blog.excerpt ?? '',
        tags: blog.tags ?? '',
        meta_title: blog.meta_title ?? '',
        meta_description: blog.meta_description ?? '',
        featured_image: blog.featured_image ?? '',
        is_featured: blog.is_featured ?? false,
        status: blog.status,
      })
      if (blog.featured_image) {
        setFeaturedImagePreview(blog.featured_image)
      }
      setIsFormReady(true)
    }
  }, [blog, isFormReady])

  useEffect(() => {
    return () => {
      if (featuredImagePreview && featuredImagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(featuredImagePreview)
      }
    }
  }, [featuredImagePreview])

  const updateMutation = useMutation({
    mutationFn: async ({ payload, file }: { payload: typeof emptyForm; file?: File }) => {
      let featured_image = payload.featured_image

      if (file) {
        featured_image = await uploadBlogImage(file)
      }

      return updateBlog(Number(blogId), { ...payload, featured_image })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blogs'] })
      queryClient.invalidateQueries({ queryKey: ['blog', blogId] })
      showToast('Blog updated successfully.')
      navigate('/blogs')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to update blog.'), 'error'),
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: Record<string, string> = {}
    const plainContent = getPlainText(form.content)

    if (form.title.trim().length < 3) {
      nextErrors.title = 'Title must be at least 3 characters.'
    }

    if (plainContent.length < 20) {
      nextErrors.content = 'Content must be at least 20 characters.'
    }

    if (form.meta_title.trim() && form.meta_title.trim().length < 5) {
      nextErrors.meta_title = 'Meta title should be at least 5 characters.'
    }

    if (form.meta_description.trim() && form.meta_description.trim().length < 20) {
      nextErrors.meta_description = 'Meta description should be at least 20 characters.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      showToast('Please fix form errors before submitting.', 'error')
      return
    }

    updateMutation.mutate({ payload: form, file: featuredImageFile ?? undefined })
  }

  const handleFeaturedImageUpload = (file: File | undefined) => {
    if (!file) return

    if (featuredImagePreview && featuredImagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(featuredImagePreview)
    }

    setFeaturedImageFile(file)
    setFeaturedImagePreview(URL.createObjectURL(file))
    showToast('Featured image selected.')
  }

  if (isLoading) {
    return <section className="page-section">Loading blog...</section>
  }

  if (!blog) {
    return <section className="page-section">Blog not found.</section>
  }

  return (
    <section className="page-section">
      <PageHeader title="Edit Blog" description={`Editing blog: ${blog.title}`} />

      <form className="blog-create-form" onSubmit={handleSubmit}>
        <label htmlFor="title">Title</label>
        <input
          id="title"
          type="text"
          placeholder="Enter blog title"
          value={form.title}
          className={errors.title ? 'input-error' : ''}
          onChange={(event) => {
            setForm((previous) => ({ ...previous, title: event.target.value }))
            setErrors((previous) => ({ ...previous, title: '' }))
          }}
          required
        />
        {errors.title ? <span className="field-error">{errors.title}</span> : null}

        <label htmlFor="excerpt">Excerpt</label>
        <textarea
          id="excerpt"
          placeholder="Short summary for cards and previews"
          value={form.excerpt}
          onChange={(event) => setForm((previous) => ({ ...previous, excerpt: event.target.value }))}
        />

        <label htmlFor="content">Content</label>
        {isFormReady ? (
          <RichTextEditor
            value={form.content}
            onChange={(value) => {
              setForm((previous) => ({ ...previous, content: value }))
              setErrors((previous) => ({ ...previous, content: '' }))
            }}
            onBlur={() => {
              if (getPlainText(form.content).length < 20) {
                setErrors((previous) => ({ ...previous, content: 'Content must be at least 20 characters.' }))
              }
            }}
          />
        ) : null}
        {errors.content ? <span className="field-error">{errors.content}</span> : null}

        <label htmlFor="featured-image">Featured Image</label>
        <input
          id="featured-image"
          type="file"
          accept="image/*"
          onChange={(event) => handleFeaturedImageUpload(event.target.files?.[0])}
        />

        {featuredImagePreview ? (
          <div className="featured-image-preview">
            <img src={featuredImagePreview} alt="Featured preview" />
            <div>
              <strong>{featuredImageFile?.name || 'Current image'}</strong>
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  if (featuredImagePreview.startsWith('blob:')) {
                    URL.revokeObjectURL(featuredImagePreview)
                  }
                  setFeaturedImageFile(null)
                  setFeaturedImagePreview('')
                  setForm((previous) => ({ ...previous, featured_image: '' }))
                }}
              >
                Remove image
              </button>
            </div>
          </div>
        ) : null}

        <label htmlFor="status">Status</label>
        <select
          id="status"
          value={form.status}
          onChange={(event) => setForm((previous) => ({ ...previous, status: event.target.value as Blog['status'] }))}
        >
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>

        <label htmlFor="tags">Tags (comma separated)</label>
        <input
          id="tags"
          type="text"
          placeholder="branding, ecommerce, strategy"
          value={form.tags}
          onChange={(event) => setForm((previous) => ({ ...previous, tags: event.target.value }))}
        />

        <label htmlFor="meta-title">Meta Title</label>
        <input
          id="meta-title"
          type="text"
          placeholder="SEO title"
          value={form.meta_title}
          className={errors.meta_title ? 'input-error' : ''}
          onChange={(event) => {
            setForm((previous) => ({ ...previous, meta_title: event.target.value }))
            setErrors((previous) => ({ ...previous, meta_title: '' }))
          }}
        />
        {errors.meta_title ? <span className="field-error">{errors.meta_title}</span> : null}

        <label htmlFor="meta-description">Meta Description</label>
        <textarea
          id="meta-description"
          placeholder="SEO description"
          value={form.meta_description}
          className={errors.meta_description ? 'input-error' : ''}
          onChange={(event) => {
            setForm((previous) => ({ ...previous, meta_description: event.target.value }))
            setErrors((previous) => ({ ...previous, meta_description: '' }))
          }}
        />
        {errors.meta_description ? <span className="field-error">{errors.meta_description}</span> : null}

        <label className="inline-check">
          <input
            type="checkbox"
            checked={form.is_featured}
            onChange={(event) => setForm((previous) => ({ ...previous, is_featured: event.target.checked }))}
          />
          Mark as featured
        </label>

        <div className="form-actions">
          <button type="submit" className="primary-btn" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </button>
          <button type="button" className="ghost-btn" onClick={() => navigate('/blogs')}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}
