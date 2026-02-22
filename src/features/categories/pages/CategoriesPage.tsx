import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useMemo, useState } from 'react'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { DataTable } from '../../../shared/components/DataTable'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { useToast } from '../../../shared/components/ToastProvider'
import { useAccessControl } from '../../../shared/hooks/useAccessControl'
import { createCategory, deleteCategory, listCategories, updateCategory } from '../../../services/api/categories.api'
import type { Category } from '../../../shared/types/api'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'

const initialForm = {
  name: '',
  display_order: 0,
  is_active: true,
}

export function CategoriesPage() {
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const { canAccess } = useAccessControl()
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [deletingCategoryId, setDeletingCategoryId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'name_asc' | 'name_desc' | 'display_order'>('name_asc')
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const canManage = canAccess('categories:write')

  const { data, isLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: listCategories,
  })

  const createMutation = useMutation({
    mutationFn: createCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      setIsCreateOpen(false)
      setForm(initialForm)
      setErrors({})
      showToast('Category created successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to create category.'), 'error'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<typeof form> }) => updateCategory(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      setEditingCategory(null)
      setForm(initialForm)
      setErrors({})
      showToast('Category updated successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to update category.'), 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      setDeletingCategoryId(null)
      showToast('Category deleted successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to delete category.'), 'error'),
  })

  const columns = useMemo(
    () => [
      { key: 'name', header: 'Category', cell: (item: Category) => item.name },
      { key: 'slug', header: 'Slug', cell: (item: Category) => item.slug },
      { key: 'order', header: 'Display Order', cell: (item: Category) => item.display_order },
      { key: 'status', header: 'Status', cell: (item: Category) => <StatusBadge status={item.is_active ? 'active' : 'inactive'} /> },
      {
        key: 'actions',
        header: 'Actions',
        exportable: false,
        cell: (item: Category) => (
          canManage ? (
            <div className="table-actions">
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  setIsCreateOpen(false)
                  setEditingCategory(item)
                  setForm({
                    name: item.name,
                    display_order: item.display_order,
                    is_active: item.is_active,
                  })
                  setErrors({})
                }}
              >
                Edit
              </button>
              <button type="button" className="danger-btn" onClick={() => setDeletingCategoryId(item.id)}>
                Delete
              </button>
            </div>
          ) : (
            <span className="muted-text">Read only</span>
          )
        ),
      },
    ],
    [canManage],
  )

  const filteredCategories = useMemo(() => {
    const items = data ?? []
    const normalizedSearch = search.trim().toLowerCase()

    if (!normalizedSearch) {
      return items
    }

    return items.filter((category) => {
      return category.name.toLowerCase().includes(normalizedSearch) || category.slug.toLowerCase().includes(normalizedSearch)
    })
  }, [data, search])

  const sortedCategories = useMemo(() => {
    const items = [...filteredCategories]

    if (sortBy === 'name_desc') {
      return items.sort((a, b) => b.name.localeCompare(a.name))
    }

    if (sortBy === 'display_order') {
      return items.sort((a, b) => a.display_order - b.display_order)
    }

    return items.sort((a, b) => a.name.localeCompare(b.name))
  }, [filteredCategories, sortBy])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!canManage) {
      showToast('You do not have permission to modify categories.', 'error')
      return
    }

    const nextErrors: Record<string, string> = {}

    if (form.name.trim().length < 2) {
      nextErrors.name = 'Name must be at least 2 characters.'
    }

    if (form.display_order < 0) {
      nextErrors.display_order = 'Display order must be 0 or more.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      showToast('Please fix form errors before submitting.', 'error')
      return
    }

    if (editingCategory) {
      updateMutation.mutate({ id: editingCategory.id, payload: form })
      return
    }

    createMutation.mutate(form)
  }

  return (
    <section className="page-section">
      <PageHeader title="Categories" description="Organize product hierarchy from /api/v1/categories." />

      <div className="list-controls">
        <input
          type="text"
          className="search-input"
          placeholder="Search categories by name or slug"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select className="sort-select" value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)}>
          <option value="name_asc">Name A-Z</option>
          <option value="name_desc">Name Z-A</option>
          <option value="display_order">Display Order</option>
        </select>
        {canManage ? (
          <button
            type="button"
            className="primary-btn inline-action-btn"
            onClick={() => {
              setEditingCategory(null)
              setForm(initialForm)
              setErrors({})
              setIsCreateOpen(true)
            }}
          >
            Create Category
          </button>
        ) : null}
      </div>

      {!canManage ? <p className="muted-text">You currently have read-only access for categories.</p> : null}

      <DataTable columns={columns} data={sortedCategories} isLoading={isLoading} tableId="categories" emptyText="No categories found." />

      <ConfirmDialog
        open={deletingCategoryId !== null}
        title="Delete Category"
        message="This action cannot be undone. Do you want to continue?"
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeletingCategoryId(null)}
        onConfirm={() => {
          if (deletingCategoryId !== null) {
            deleteMutation.mutate(deletingCategoryId)
          }
        }}
      />

      {isCreateOpen ? (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label="Create Category">
          <div className="confirm-card form-popup-card">
            <h3>Create Category</h3>
            <p>Create a new category for product organization.</p>

            <form className="popup-form" onSubmit={handleSubmit}>
              <input
                type="text"
                placeholder="Name"
                value={form.name}
                className={errors.name ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((previous) => ({ ...previous, name: event.target.value }))
                  setErrors((previous) => ({ ...previous, name: '' }))
                }}
                required
              />
              {errors.name ? <span className="field-error">{errors.name}</span> : null}

              <input
                type="number"
                min="0"
                placeholder="Display Order"
                value={form.display_order}
                className={errors.display_order ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((previous) => ({ ...previous, display_order: Number(event.target.value) }))
                  setErrors((previous) => ({ ...previous, display_order: '' }))
                }}
              />
              {errors.display_order ? <span className="field-error">{errors.display_order}</span> : null}

              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(event) => setForm((previous) => ({ ...previous, is_active: event.target.checked }))}
                />
                Active
              </label>

              <div className="confirm-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => {
                    setIsCreateOpen(false)
                    setForm(initialForm)
                    setErrors({})
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {editingCategory ? (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label="Edit Category">
          <div className="confirm-card form-popup-card">
            <h3>Edit Category</h3>
            <p>Update category details.</p>

            <form className="popup-form" onSubmit={handleSubmit}>
              <input
                type="text"
                placeholder="Name"
                value={form.name}
                className={errors.name ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((previous) => ({ ...previous, name: event.target.value }))
                  setErrors((previous) => ({ ...previous, name: '' }))
                }}
                required
              />
              {errors.name ? <span className="field-error">{errors.name}</span> : null}

              <input
                type="number"
                min="0"
                placeholder="Display Order"
                value={form.display_order}
                className={errors.display_order ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((previous) => ({ ...previous, display_order: Number(event.target.value) }))
                  setErrors((previous) => ({ ...previous, display_order: '' }))
                }}
              />
              {errors.display_order ? <span className="field-error">{errors.display_order}</span> : null}

              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(event) => setForm((previous) => ({ ...previous, is_active: event.target.checked }))}
                />
                Active
              </label>

              <div className="confirm-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => {
                    setEditingCategory(null)
                    setForm(initialForm)
                    setErrors({})
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? 'Updating...' : 'Update Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  )
}
