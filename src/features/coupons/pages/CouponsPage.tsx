import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useMemo, useState } from 'react'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { DataTable } from '../../../shared/components/DataTable'
import { PaginationControls } from '../../../shared/components/PaginationControls'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { useToast } from '../../../shared/components/ToastProvider'
import { useAccessControl } from '../../../shared/hooks/useAccessControl'
import { createCoupon, deleteCoupon, listCoupons, updateCoupon } from '../../../services/api/coupons.api'
import type { Coupon } from '../../../shared/types/api'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'

const initialForm = {
  code: '',
  coupon_type: 'percentage' as Coupon['coupon_type'],
  discount_value: 0,
  is_active: true,
}

export function CouponsPage() {
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const { canAccess } = useAccessControl()
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [deletingCouponId, setDeletingCouponId] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'code_asc' | 'discount_desc'>('newest')
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const canManage = canAccess('coupons:write')

  const { data, isLoading } = useQuery({
    queryKey: ['coupons', page, search],
    queryFn: () => listCoupons({ page, page_size: 10, search: search || undefined }),
  })

  const createMutation = useMutation({
    mutationFn: createCoupon,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coupons'] })
      setForm(initialForm)
      setIsCreateOpen(false)
      setErrors({})
      showToast('Coupon created successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to create coupon.'), 'error'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<typeof form> }) => updateCoupon(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coupons'] })
      setEditingCoupon(null)
      setIsCreateOpen(false)
      setForm(initialForm)
      setErrors({})
      showToast('Coupon updated successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to update coupon.'), 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteCoupon,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['coupons'] })
      setDeletingCouponId(null)
      showToast('Coupon deleted successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to delete coupon.'), 'error'),
  })

  const isSubmitting = createMutation.isPending || updateMutation.isPending

  const columns = useMemo(
    () => [
      { key: 'code', header: 'Code', cell: (item: Coupon) => item.code },
      { key: 'type', header: 'Type', cell: (item: Coupon) => item.coupon_type.replace('_', ' ') },
      { key: 'discount', header: 'Discount', cell: (item: Coupon) => item.discount_value },
      { key: 'active', header: 'Status', cell: (item: Coupon) => <StatusBadge status={item.is_active ? 'active' : 'inactive'} /> },
      {
        key: 'actions',
        header: 'Actions',
        exportable: false,
        cell: (item: Coupon) => (
          canManage ? (
            <div className="table-actions">
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  setEditingCoupon(item)
                  setIsCreateOpen(true)
                  setForm({
                    code: item.code,
                    coupon_type: item.coupon_type,
                    discount_value: item.discount_value,
                    is_active: item.is_active,
                  })
                  setErrors({})
                }}
              >
                Edit
              </button>
              <button type="button" className="danger-btn" onClick={() => setDeletingCouponId(item.id)}>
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

  const sortedCoupons = useMemo(() => {
    const items = [...(data?.items ?? [])]

    if (sortBy === 'code_asc') {
      return items.sort((a, b) => a.code.localeCompare(b.code))
    }

    if (sortBy === 'discount_desc') {
      return items.sort((a, b) => b.discount_value - a.discount_value)
    }

    if (sortBy === 'oldest') {
      return items.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    }

    return items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }, [data?.items, sortBy])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!canManage) {
      showToast('You do not have permission to modify coupons.', 'error')
      return
    }

    const nextErrors: Record<string, string> = {}

    if (form.code.trim().length < 3) {
      nextErrors.code = 'Code must be at least 3 characters.'
    }

    if (form.discount_value <= 0) {
      nextErrors.discount_value = 'Discount value must be greater than 0.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      showToast('Please fix form errors before submitting.', 'error')
      return
    }

    if (editingCoupon) {
      updateMutation.mutate({ id: editingCoupon.id, payload: form })
      return
    }

    createMutation.mutate(form)
  }

  return (
    <section className="page-section">
      <PageHeader title="Coupons" description="Create and manage discount coupons from /api/v1/coupons." />

      <form className="list-controls" onSubmit={(event) => {
        event.preventDefault()
        setSearch(searchInput.trim())
        setPage(1)
      }}>
        <input
          type="text"
          className="search-input"
          placeholder="Search coupons by code"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <select className="sort-select" value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)}>
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="code_asc">Code A-Z</option>
          <option value="discount_desc">Discount High-Low</option>
        </select>
        <button type="submit" className="ghost-btn inline-action-btn">Search</button>
        {canManage ? (
          <button
            type="button"
            className="primary-btn inline-action-btn"
            onClick={() => {
              setEditingCoupon(null)
              setForm(initialForm)
              setErrors({})
              setIsCreateOpen(true)
            }}
          >
            Create Coupon
          </button>
        ) : null}
      </form>

      {!canManage ? <p className="muted-text">You currently have read-only access for coupons.</p> : null}

      <DataTable columns={columns} data={sortedCoupons} isLoading={isLoading} tableId="coupons" emptyText="No coupons found." />
      <PaginationControls page={page} totalPages={data?.pages ?? 1} onPageChange={setPage} />

      <ConfirmDialog
        open={deletingCouponId !== null}
        title="Delete Coupon"
        message="This action cannot be undone. Do you want to continue?"
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeletingCouponId(null)}
        onConfirm={() => {
          if (deletingCouponId !== null) {
            deleteMutation.mutate(deletingCouponId)
          }
        }}
      />

      {isCreateOpen ? (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label="Create Coupon">
          <div className="confirm-card form-popup-card">
            <h3>{editingCoupon ? 'Edit Coupon' : 'Create Coupon'}</h3>
            <p>{editingCoupon ? 'Update coupon details and status.' : 'Create a new coupon with discount configuration.'}</p>

            <form className="popup-form" onSubmit={handleSubmit}>
              <input
                type="text"
                placeholder="Code"
                value={form.code}
                className={errors.code ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((previous) => ({ ...previous, code: event.target.value.toUpperCase() }))
                  setErrors((previous) => ({ ...previous, code: '' }))
                }}
                required
              />
              {errors.code ? <span className="field-error">{errors.code}</span> : null}

              <select
                value={form.coupon_type}
                onChange={(event) => setForm((previous) => ({ ...previous, coupon_type: event.target.value as Coupon['coupon_type'] }))}
              >
                <option value="percentage">Percentage</option>
                <option value="fixed_amount">Fixed Amount</option>
                <option value="free_shipping">Free Shipping</option>
              </select>

              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="Discount Value"
                value={form.discount_value}
                className={errors.discount_value ? 'input-error' : ''}
                onChange={(event) => {
                  setForm((previous) => ({ ...previous, discount_value: Number(event.target.value) }))
                  setErrors((previous) => ({ ...previous, discount_value: '' }))
                }}
                required
              />
              {errors.discount_value ? <span className="field-error">{errors.discount_value}</span> : null}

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
                    setEditingCoupon(null)
                    setForm(initialForm)
                    setErrors({})
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={isSubmitting}>
                  {editingCoupon
                    ? (updateMutation.isPending ? 'Updating...' : 'Update Coupon')
                    : (createMutation.isPending ? 'Creating...' : 'Create Coupon')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  )
}
