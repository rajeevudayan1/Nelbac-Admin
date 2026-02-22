import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useEffect, useMemo, useState } from 'react'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { DataTable } from '../../../shared/components/DataTable'
import { PaginationControls } from '../../../shared/components/PaginationControls'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { useToast } from '../../../shared/components/ToastProvider'
import { useAccessControl } from '../../../shared/hooks/useAccessControl'
import { listAllActiveRoles } from '../../../services/api/roles.api'
import { createUser, deleteUser, listUsers, updateUser } from '../../../services/api/users.api'
import type { User } from '../../../shared/types/api'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'

const initialCreateForm = {
  full_name: '',
  username: '',
  email: '',
  password: '',
  role_id: '',
}

const initialEditForm = {
  full_name: '',
  email: '',
  is_active: true,
  is_verified: false,
  is_admin: false,
  role_id: '',
}

export function UsersPage() {
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const { canAccess } = useAccessControl()
  const canManage = canAccess('users:write')
  const [createForm, setCreateForm] = useState(initialCreateForm)
  const [editForm, setEditForm] = useState(initialEditForm)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [deletingUserId, setDeletingUserId] = useState<number | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 10

  const { data, isLoading } = useQuery({
    queryKey: ['users', 'admin', search],
    queryFn: () => listUsers({ page: 1, page_size: 10, search: search || undefined }),
  })

  const rolesQuery = useQuery({
    queryKey: ['roles', 'active-options', 'all'],
    queryFn: listAllActiveRoles,
  })

  const roleOptions = useMemo(() => {
    const data = rolesQuery.data as unknown

    if (Array.isArray(data)) {
      return data
    }

    if (data && typeof data === 'object' && 'items' in data) {
      const items = (data as { items?: unknown }).items
      return Array.isArray(items) ? items : []
    }

    return []
  }, [rolesQuery.data])

  const adminUsers = useMemo(() => (data?.items ?? []).filter((user) => user.is_admin || Boolean(user.role_id)), [data?.items])
  const totalPages = Math.max(1, Math.ceil(adminUsers.length / pageSize))

  const paginatedAdminUsers = useMemo(() => {
    const startIndex = (page - 1) * pageSize
    return adminUsers.slice(startIndex, startIndex + pageSize)
  }, [adminUsers, page])

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages)
    }
  }, [page, totalPages])

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setCreateForm(initialCreateForm)
      setIsCreateOpen(false)
      showToast('User created successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to create user.'), 'error'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Parameters<typeof updateUser>[1] }) => updateUser(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setEditingUser(null)
      setEditForm(initialEditForm)
      showToast('User updated successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to update user.'), 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      setDeletingUserId(null)
      showToast('User deleted successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to delete user.'), 'error'),
  })

  const columns = useMemo(
    () => [
      { key: 'name', header: 'User', cell: (item: User) => item.full_name || item.username },
      { key: 'email', header: 'Email', cell: (item: User) => item.email },
      { key: 'verify', header: 'Verified', cell: (item: User) => <StatusBadge status={item.is_verified ? 'verified' : 'pending'} /> },
      { key: 'active', header: 'Active', cell: (item: User) => <StatusBadge status={item.is_active ? 'active' : 'inactive'} /> },
      {
        key: 'actions',
        header: 'Actions',
        exportable: false,
        cell: (item: User) => (
          canManage ? (
            <div className="table-actions">
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  setEditingUser(item)
                  setEditForm({
                    full_name: item.full_name ?? '',
                    email: item.email,
                    is_active: item.is_active,
                    is_verified: item.is_verified,
                    is_admin: item.is_admin,
                    role_id: item.role_id ? String(item.role_id) : '',
                  })
                }}
              >
                Edit
              </button>
              <button type="button" className="danger-btn" onClick={() => setDeletingUserId(item.id)}>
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

  const handleCreateSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!canManage) {
      showToast('You do not have permission to create users.', 'error')
      return
    }

    createMutation.mutate({
      full_name: createForm.full_name.trim() || undefined,
      username: createForm.username.trim(),
      email: createForm.email.trim(),
      password: createForm.password,
      is_admin: true,
      role_id: createForm.role_id ? Number(createForm.role_id) : undefined,
    })
  }

  const handleEditSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!editingUser) {
      return
    }

    if (!canManage) {
      showToast('You do not have permission to update users.', 'error')
      return
    }

    updateMutation.mutate({
      id: editingUser.id,
      payload: {
        full_name: editForm.full_name.trim() || undefined,
        email: editForm.email.trim(),
        is_active: editForm.is_active,
        is_verified: editForm.is_verified,
        is_admin: editForm.is_admin,
        role_id: editForm.role_id ? Number(editForm.role_id) : null,
      },
    })
  }

  return (
    <section className="page-section">
      <PageHeader title="Admin Users" description="Manage admin users, roles, and permissions from /api/v1/users endpoints." />
      {!canManage ? <p className="muted-text">You currently have read-only access for users.</p> : null}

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
          placeholder="Search admin users"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <button type="submit" className="ghost-btn inline-action-btn">
          Search
        </button>
        {canManage ? (
          <button
            type="button"
            className="primary-btn inline-action-btn"
            onClick={() => {
              setCreateForm(initialCreateForm)
              setIsCreateOpen(true)
            }}
          >
            Create Admin
          </button>
        ) : null}
      </form>

      <DataTable columns={columns} data={paginatedAdminUsers} isLoading={isLoading} tableId="admin-users" emptyText="No admin users found." />
      <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />

      {isCreateOpen ? (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label="Create Admin User">
          <div className="confirm-card form-popup-card">
            <h3>Create Admin User</h3>
            <p>Add a new admin account and optionally assign a role.</p>

            <form className="popup-form" onSubmit={handleCreateSubmit}>
              <input
                type="text"
                placeholder="Full name"
                value={createForm.full_name}
                onChange={(event) => setCreateForm((previous) => ({ ...previous, full_name: event.target.value }))}
              />
              <input
                type="text"
                placeholder="Username"
                value={createForm.username}
                onChange={(event) => setCreateForm((previous) => ({ ...previous, username: event.target.value }))}
                required
              />
              <input
                type="email"
                placeholder="Email"
                value={createForm.email}
                onChange={(event) => setCreateForm((previous) => ({ ...previous, email: event.target.value }))}
                required
              />
              <input
                type="password"
                placeholder="Temporary password"
                value={createForm.password}
                onChange={(event) => setCreateForm((previous) => ({ ...previous, password: event.target.value }))}
                minLength={8}
                required
              />
              <select
                value={createForm.role_id}
                onChange={(event) => setCreateForm((previous) => ({ ...previous, role_id: event.target.value }))}
              >
                <option value="">Select role (optional)</option>
                {roleOptions.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>

              <div className="confirm-actions">
                <button type="button" className="ghost-btn" onClick={() => setIsCreateOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={deletingUserId !== null}
        title="Delete User"
        message="This action cannot be undone. Do you want to continue?"
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeletingUserId(null)}
        onConfirm={() => {
          if (deletingUserId !== null) {
            deleteMutation.mutate(deletingUserId)
          }
        }}
      />

      {editingUser ? (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label="Edit Admin User">
          <div className="confirm-card form-popup-card">
            <h3>Edit Admin User</h3>
            <p>Update account details, status, and role assignment.</p>

            <form className="popup-form" onSubmit={handleEditSubmit}>
              <input
                type="text"
                placeholder="Full name"
                value={editForm.full_name}
                onChange={(event) => setEditForm((previous) => ({ ...previous, full_name: event.target.value }))}
              />
              <input
                type="email"
                placeholder="Email"
                value={editForm.email}
                onChange={(event) => setEditForm((previous) => ({ ...previous, email: event.target.value }))}
                required
              />
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={editForm.is_active}
                  onChange={(event) => setEditForm((previous) => ({ ...previous, is_active: event.target.checked }))}
                />
                Active
              </label>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={editForm.is_verified}
                  onChange={(event) => setEditForm((previous) => ({ ...previous, is_verified: event.target.checked }))}
                />
                Verified
              </label>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={editForm.is_admin}
                  onChange={(event) => setEditForm((previous) => ({ ...previous, is_admin: event.target.checked }))}
                />
                Admin
              </label>
              <select
                value={editForm.role_id}
                onChange={(event) => setEditForm((previous) => ({ ...previous, role_id: event.target.value }))}
              >
                <option value="">No role</option>
                {roleOptions.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>

              <div className="confirm-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => {
                    setEditingUser(null)
                    setEditForm(initialEditForm)
                  }}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  )
}
