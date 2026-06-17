import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useMemo, useState } from 'react'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { DataTable } from '../../../shared/components/DataTable'
import { PaginationControls } from '../../../shared/components/PaginationControls'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { useToast } from '../../../shared/components/ToastProvider'
import { useAccessControl } from '../../../shared/hooks/useAccessControl'
import {
  bulkUploadPincodes,
  createPincode,
  deletePincode,
  listPincodes,
  togglePincodeStatus,
  updatePincode,
} from '../../../services/api/delivery.api'
import type { DeliveryPincode, DeliveryPincodeCreatePayload } from '../../../shared/types/api'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'

type ActiveFilter = 'all' | 'active' | 'inactive'

const initialForm = {
  pincode: '',
  city: '',
  state: '',
  country: 'India',
  region: '',
  estimated_delivery_days: 5,
  delivery_charge: 0,
  free_delivery_threshold: '',
  is_active: true,
  is_cod_available: true,
  notes: '',
}

type FormState = typeof initialForm

function toPayload(form: FormState): DeliveryPincodeCreatePayload {
  return {
    pincode: form.pincode.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    country: form.country.trim() || 'India',
    region: form.region.trim() || undefined,
    estimated_delivery_days: Number(form.estimated_delivery_days),
    delivery_charge: Number(form.delivery_charge),
    free_delivery_threshold: form.free_delivery_threshold === '' ? undefined : Number(form.free_delivery_threshold),
    is_active: form.is_active,
    is_cod_available: form.is_cod_available,
    notes: form.notes.trim() || undefined,
  }
}

export function DeliveryPage() {
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const { canAccess } = useAccessControl()
  const canManage = canAccess('delivery:write')

  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all')

  const [form, setForm] = useState<FormState>(initialForm)
  const [editing, setEditing] = useState<DeliveryPincode | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const [isBulkOpen, setIsBulkOpen] = useState(false)
  const [bulkText, setBulkText] = useState('')

  const isActiveParam = activeFilter === 'all' ? undefined : activeFilter === 'active'

  const { data, isLoading } = useQuery({
    queryKey: ['delivery', page, search, activeFilter],
    queryFn: () => listPincodes({ page, page_size: 10, search: search || undefined, is_active: isActiveParam }),
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['delivery'] })

  const createMutation = useMutation({
    mutationFn: createPincode,
    onSuccess: () => {
      invalidate()
      setIsCreateOpen(false)
      setForm(initialForm)
      showToast('Pincode added successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to add pincode.'), 'error'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: DeliveryPincodeCreatePayload }) => {
      const rest = { ...payload } as Partial<DeliveryPincodeCreatePayload>
      delete rest.pincode
      return updatePincode(id, rest)
    },
    onSuccess: () => {
      invalidate()
      setEditing(null)
      setForm(initialForm)
      showToast('Pincode updated successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to update pincode.'), 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: deletePincode,
    onSuccess: () => {
      invalidate()
      setDeletingId(null)
      showToast('Pincode deleted successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to delete pincode.'), 'error'),
  })

  const toggleMutation = useMutation({
    mutationFn: togglePincodeStatus,
    onSuccess: (updated) => {
      invalidate()
      showToast(`Pincode ${updated.pincode} is now ${updated.is_active ? 'active' : 'inactive'}.`)
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to toggle status.'), 'error'),
  })

  const bulkMutation = useMutation({
    mutationFn: bulkUploadPincodes,
    onSuccess: (result) => {
      invalidate()
      setIsBulkOpen(false)
      setBulkText('')
      const created = typeof result.created === 'number' ? result.created : undefined
      showToast(created !== undefined ? `Uploaded ${created} pincodes.` : 'Bulk upload complete.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Bulk upload failed.'), 'error'),
  })

  const openEdit = (item: DeliveryPincode) => {
    setIsCreateOpen(false)
    setEditing(item)
    setForm({
      pincode: item.pincode,
      city: item.city,
      state: item.state,
      country: item.country,
      region: item.region ?? '',
      estimated_delivery_days: item.estimated_delivery_days,
      delivery_charge: item.delivery_charge,
      free_delivery_threshold: item.free_delivery_threshold == null ? '' : String(item.free_delivery_threshold),
      is_active: item.is_active,
      is_cod_available: item.is_cod_available,
      notes: item.notes ?? '',
    })
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canManage) return

    const payload = toPayload(form)
    if (!payload.pincode || !payload.city || !payload.state) {
      showToast('Pincode, city and state are required.', 'error')
      return
    }

    if (editing) {
      updateMutation.mutate({ id: editing.id, payload })
    } else {
      createMutation.mutate(payload)
    }
  }

  const parsedBulk = useMemo(() => {
    const rows = bulkText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => line.split(',').map((part) => part.trim()))
    const valid = rows
      .filter((cols) => cols[0] && cols[1] && cols[2])
      .map<DeliveryPincodeCreatePayload>((cols) => ({
        pincode: cols[0],
        city: cols[1],
        state: cols[2],
        country: cols[3] || 'India',
      }))
    return { total: rows.length, valid }
  }, [bulkText])

  const handleBulkSubmit = () => {
    if (!parsedBulk.valid.length) {
      showToast('Add at least one valid line: pincode, city, state', 'error')
      return
    }
    if (parsedBulk.valid.length > 1000) {
      showToast('Bulk upload is limited to 1000 pincodes at a time.', 'error')
      return
    }
    bulkMutation.mutate(parsedBulk.valid)
  }

  const columns = [
    { key: 'pincode', header: 'Pincode', cell: (item: DeliveryPincode) => <strong>{item.pincode}</strong> },
    { key: 'city', header: 'City', cell: (item: DeliveryPincode) => item.city },
    { key: 'state', header: 'State', cell: (item: DeliveryPincode) => item.state },
    { key: 'cod', header: 'COD', cell: (item: DeliveryPincode) => <StatusBadge status={item.is_cod_available ? 'available' : 'unavailable'} /> },
    { key: 'days', header: 'Days', cell: (item: DeliveryPincode) => item.estimated_delivery_days },
    { key: 'charge', header: 'Charge', cell: (item: DeliveryPincode) => `₹${item.delivery_charge.toFixed(2)}` },
    { key: 'status', header: 'Status', cell: (item: DeliveryPincode) => <StatusBadge status={item.is_active ? 'active' : 'inactive'} /> },
    {
      key: 'actions',
      header: 'Actions',
      exportable: false,
      cell: (item: DeliveryPincode) =>
        canManage ? (
          <div className="table-actions">
            <button type="button" className="ghost-btn" onClick={() => openEdit(item)}>Edit</button>
            <button type="button" className="ghost-btn" disabled={toggleMutation.isPending} onClick={() => toggleMutation.mutate(item.id)}>
              {item.is_active ? 'Deactivate' : 'Activate'}
            </button>
            <button type="button" className="danger-btn" onClick={() => setDeletingId(item.id)}>Delete</button>
          </div>
        ) : (
          <span className="muted-text">Read only</span>
        ),
    },
  ]

  const totalPages = data?.pages ?? data?.total_pages ?? 1

  return (
    <section className="page-section">
      <PageHeader title="Delivery Pincodes" description="Manage serviceable pincodes, COD, charges, and delivery estimates." />

      {!canManage ? <p className="muted-text">You currently have read-only access for delivery pincodes.</p> : null}

      {data && data.total === 0 && !search ? (
        <div className="info-banner">No pincodes yet — delivery checks return “not available” until you add some.</div>
      ) : null}

      <form
        className="list-controls"
        onSubmit={(event) => {
          event.preventDefault()
          setSearch(searchInput.trim())
          setPage(1)
        }}
      >
        <input
          type="text"
          className="search-input"
          placeholder="Search by pincode, city or state"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <select
          className="sort-select"
          value={activeFilter}
          onChange={(event) => {
            setActiveFilter(event.target.value as ActiveFilter)
            setPage(1)
          }}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <button type="submit" className="ghost-btn inline-action-btn">Search</button>
        {canManage ? (
          <>
            <button
              type="button"
              className="primary-btn inline-action-btn"
              onClick={() => {
                setEditing(null)
                setForm(initialForm)
                setIsCreateOpen(true)
              }}
            >
              Add Pincode
            </button>
            <button type="button" className="ghost-btn inline-action-btn" onClick={() => setIsBulkOpen(true)}>
              Bulk Upload
            </button>
          </>
        ) : null}
      </form>

      <DataTable columns={columns} data={data?.items ?? []} isLoading={isLoading} tableId="delivery" emptyText="No pincodes found." />
      <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />

      <ConfirmDialog
        open={deletingId !== null}
        title="Delete Pincode"
        message="This action cannot be undone. Delivery checks for this pincode will return not available."
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeletingId(null)}
        onConfirm={() => {
          if (deletingId !== null) deleteMutation.mutate(deletingId)
        }}
      />

      {(isCreateOpen || editing) ? (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label={editing ? 'Edit Pincode' : 'Add Pincode'}>
          <div className="confirm-card form-popup-card">
            <h3>{editing ? `Edit Pincode ${editing.pincode}` : 'Add Pincode'}</h3>
            <form className="popup-form" onSubmit={handleSubmit}>
              <div className="form-grid">
                <input
                  type="text"
                  placeholder="Pincode *"
                  value={form.pincode}
                  disabled={Boolean(editing)}
                  onChange={(event) => setForm((p) => ({ ...p, pincode: event.target.value }))}
                  required
                />
                <input type="text" placeholder="Region (optional)" value={form.region} onChange={(e) => setForm((p) => ({ ...p, region: e.target.value }))} />
                <input type="text" placeholder="City *" value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} required />
                <input type="text" placeholder="State *" value={form.state} onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))} required />
                <input type="text" placeholder="Country" value={form.country} onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))} />
                <label className="field-label">
                  Estimated delivery days
                  <input type="number" min={0} value={form.estimated_delivery_days} onChange={(e) => setForm((p) => ({ ...p, estimated_delivery_days: Number(e.target.value) }))} />
                </label>
                <label className="field-label">
                  Delivery charge (₹)
                  <input type="number" min={0} step="0.01" value={form.delivery_charge} onChange={(e) => setForm((p) => ({ ...p, delivery_charge: Number(e.target.value) }))} />
                </label>
                <label className="field-label">
                  Free delivery threshold (₹, optional)
                  <input type="number" min={0} step="0.01" value={form.free_delivery_threshold} onChange={(e) => setForm((p) => ({ ...p, free_delivery_threshold: e.target.value }))} />
                </label>
              </div>

              <label className="inline-check">
                <input type="checkbox" checked={form.is_active} onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))} />
                Active
              </label>
              <label className="inline-check">
                <input type="checkbox" checked={form.is_cod_available} onChange={(e) => setForm((p) => ({ ...p, is_cod_available: e.target.checked }))} />
                Cash on delivery available
              </label>
              <textarea placeholder="Notes (optional)" rows={2} value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} />

              <div className="confirm-actions">
                <button type="button" className="ghost-btn" onClick={() => { setIsCreateOpen(false); setEditing(null); setForm(initialForm) }}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={createMutation.isPending || updateMutation.isPending}>
                  {editing
                    ? (updateMutation.isPending ? 'Saving...' : 'Save Changes')
                    : (createMutation.isPending ? 'Adding...' : 'Add Pincode')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {isBulkOpen ? (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label="Bulk Upload Pincodes">
          <div className="confirm-card form-popup-card">
            <h3>Bulk Upload Pincodes</h3>
            <p className="muted-text" style={{ margin: 0 }}>
              One per line as <code>pincode, city, state</code> (optional 4th column: country). Up to 1000 rows.
            </p>
            <textarea
              className="bulk-textarea"
              rows={10}
              placeholder={'560001, Bengaluru, Karnataka\n110001, New Delhi, Delhi'}
              value={bulkText}
              onChange={(event) => setBulkText(event.target.value)}
            />
            <p className="muted-text" style={{ marginTop: '0.4rem' }}>
              {parsedBulk.valid.length} valid of {parsedBulk.total} lines
            </p>
            <div className="confirm-actions">
              <button type="button" className="ghost-btn" onClick={() => { setIsBulkOpen(false); setBulkText('') }}>Cancel</button>
              <button type="button" className="primary-btn" disabled={bulkMutation.isPending} onClick={handleBulkSubmit}>
                {bulkMutation.isPending ? 'Uploading...' : `Upload ${parsedBulk.valid.length || ''}`.trim()}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
