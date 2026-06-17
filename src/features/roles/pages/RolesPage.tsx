import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Archive, Eye, EyeOff, LayoutDashboard, Mail, Package, Pencil, Plus, ReceiptText, Settings, Shield, SquareStack, TicketPercent, Trash2, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { DataTable } from '../../../shared/components/DataTable'
import { PaginationControls } from '../../../shared/components/PaginationControls'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { useToast } from '../../../shared/components/ToastProvider'
import { useAccessControl } from '../../../shared/hooks/useAccessControl'
import { listRoles, createRole, updateRole, deleteRole, getRole, assignPermissions, removePermissions } from '../../../services/api/roles.api'
import { listAllPermissions, seedDefaultPermissions } from '../../../services/api/permissions.api'
import type { Role, Permission, RoleWithPermissions } from '../../../shared/types/api'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'

// Icon + label mapping for each resource
const resourceMeta: Record<string, { icon: LucideIcon; label: string; color: string }> = {
  dashboard: { icon: LayoutDashboard, label: 'Dashboard', color: '#6366f1' },
  product: { icon: Package, label: 'Products', color: '#f59e0b' },
  category: { icon: SquareStack, label: 'Categories', color: '#10b981' },
  order: { icon: ReceiptText, label: 'Orders', color: '#3b82f6' },
  user: { icon: Users, label: 'Users', color: '#8b5cf6' },
  role: { icon: Shield, label: 'Roles', color: '#ec4899' },
  coupon: { icon: TicketPercent, label: 'Coupons', color: '#14b8a6' },
  blog: { icon: Archive, label: 'Blogs', color: '#f97316' },
  email_template: { icon: Mail, label: 'Email Templates', color: '#0ea5e9' },
  settings: { icon: Settings, label: 'Settings', color: '#64748b' },
}

const actionIcons: Record<string, LucideIcon> = {
  read: Eye,
  create: Plus,
  update: Pencil,
  delete: Trash2,
}

const actionLabels: Record<string, string> = {
  read: 'View',
  create: 'Create',
  update: 'Edit',
  delete: 'Delete',
}

const initialCreateForm = { name: '', description: '', is_active: true }
const initialEditForm = { name: '', description: '', is_active: true }

function isSuperAdminRole(role: Pick<Role, 'name'> | null | undefined) {
  if (!role?.name) return false
  const normalized = role.name.replace(/[_-]/g, ' ').trim().toLowerCase()
  return normalized === 'super admin'
}

export function RolesPage() {
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const { canAccess } = useAccessControl()
  const canManage = canAccess('roles:write')

  const [createForm, setCreateForm] = useState(initialCreateForm)
  const [editForm, setEditForm] = useState(initialEditForm)
  const [editingRole, setEditingRole] = useState<Role | null>(null)
  const [deletingRoleId, setDeletingRoleId] = useState<number | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 10

  // Permission management state
  const [managingRole, setManagingRole] = useState<RoleWithPermissions | null>(null)
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<Set<number>>(new Set())
  const [permissionSearch, setPermissionSearch] = useState('')

  const { data: rolesData, isLoading } = useQuery({
    queryKey: ['roles', page, search],
    queryFn: () => listRoles({ page, page_size: pageSize, search: search || undefined }),
  })

  const { data: allPermissions, isLoading: permissionsLoading, isError: permissionsError, error: permissionsErrorObj } = useQuery({
    queryKey: ['permissions', 'all'],
    queryFn: listAllPermissions,
  })

  const totalPages = rolesData ? Math.ceil(rolesData.total / pageSize) : 1

  useEffect(() => {
    if (page > totalPages) setPage(Math.max(1, totalPages))
  }, [page, totalPages])

  // Group permissions by resource
  const permissionsByResource = useMemo(() => {
    if (!allPermissions) return {}
    const grouped: Record<string, Permission[]> = {}
    for (const perm of allPermissions) {
      const resource = perm.resource || 'other'
      if (!grouped[resource]) grouped[resource] = []
      grouped[resource].push(perm)
    }
    // Sort resources alphabetically
    const sorted: Record<string, Permission[]> = {}
    for (const key of Object.keys(grouped).sort()) {
      sorted[key] = grouped[key].sort((a, b) => a.action.localeCompare(b.action))
    }
    return sorted
  }, [allPermissions])

  // Filter permissions by search
  const filteredResources = useMemo(() => {
    if (!permissionSearch.trim()) return permissionsByResource
    const q = permissionSearch.toLowerCase()
    const filtered: Record<string, Permission[]> = {}
    for (const [resource, perms] of Object.entries(permissionsByResource)) {
      if (resource.toLowerCase().includes(q)) {
        filtered[resource] = perms
      } else {
        const matching = perms.filter((p) => p.name.toLowerCase().includes(q) || p.action.toLowerCase().includes(q))
        if (matching.length > 0) filtered[resource] = matching
      }
    }
    return filtered
  }, [permissionsByResource, permissionSearch])

  // Mutations
  const createMutation = useMutation({
    mutationFn: createRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      setCreateForm(initialCreateForm)
      setIsCreateOpen(false)
      showToast('Role created successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to create role.'), 'error'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Parameters<typeof updateRole>[1] }) => updateRole(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      setEditingRole(null)
      setEditForm(initialEditForm)
      showToast('Role updated successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to update role.'), 'error'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      setDeletingRoleId(null)
      showToast('Role deleted successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to delete role.'), 'error'),
  })

  const savePermissionsMutation = useMutation({
    mutationFn: async ({ roleId, currentPermIds, newPermIds }: { roleId: number; currentPermIds: number[]; newPermIds: number[] }) => {
      const toAssign = newPermIds.filter((id) => !currentPermIds.includes(id))
      const toRemove = currentPermIds.filter((id) => !newPermIds.includes(id))

      if (toRemove.length > 0) {
        await removePermissions(roleId, toRemove)
      }
      if (toAssign.length > 0) {
        await assignPermissions(roleId, toAssign)
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] })
      setManagingRole(null)
      setSelectedPermissionIds(new Set())
      setPermissionSearch('')
      showToast('Permissions updated successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to update permissions.'), 'error'),
  })

  const seedPermissionsMutation = useMutation({
    mutationFn: seedDefaultPermissions,
    onSuccess: ({ created, skipped }) => {
      queryClient.invalidateQueries({ queryKey: ['permissions'] })
      showToast(`Seeded ${created} permissions (${skipped} already existed).`)
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to seed permissions.'), 'error'),
  })

  const openPermissionsPanel = useCallback(async (role: Role) => {
    if (isSuperAdminRole(role)) {
      showToast('Super Admin permissions are fixed and cannot be changed.', 'error')
      return
    }

    try {
      const roleWithPerms = await getRole(role.id)
      setManagingRole(roleWithPerms)
      setSelectedPermissionIds(new Set(roleWithPerms.permissions.map((p) => p.id)))
      setPermissionSearch('')
    } catch {
      showToast('Failed to load role permissions.', 'error')
    }
  }, [showToast])

  const togglePermission = useCallback((permId: number) => {
    setSelectedPermissionIds((prev) => {
      const next = new Set(prev)
      if (next.has(permId)) {
        next.delete(permId)
      } else {
        next.add(permId)
      }
      return next
    })
  }, [])

  const toggleResourceGroup = useCallback((perms: Permission[]) => {
    setSelectedPermissionIds((prev) => {
      const next = new Set(prev)
      const allSelected = perms.every((p) => next.has(p.id))
      for (const p of perms) {
        if (allSelected) {
          next.delete(p.id)
        } else {
          next.add(p.id)
        }
      }
      return next
    })
  }, [])

  const columns = useMemo(
    () => [
      { key: 'name', header: 'Role Name', cell: (item: Role) => <strong>{item.name}</strong> },
      {
        key: 'description',
        header: 'Description',
        cell: (item: Role) => <span className="muted-text">{item.description || '—'}</span>,
      },
      {
        key: 'system',
        header: 'Type',
        cell: (item: Role) => (
          <StatusBadge status={item.is_system_role ? 'system' : 'custom'} />
        ),
      },
      {
        key: 'status',
        header: 'Status',
        cell: (item: Role) => <StatusBadge status={item.is_active ? 'active' : 'inactive'} />,
      },
      {
        key: 'actions',
        header: 'Actions',
        exportable: false,
        cell: (item: Role) =>
          canManage ? (
            <div className="table-actions">
              {!isSuperAdminRole(item) && (
                <button type="button" className="ghost-btn" onClick={() => openPermissionsPanel(item)}>
                  Permissions
                </button>
              )}
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  setEditingRole(item)
                  setEditForm({
                    name: item.name,
                    description: item.description ?? '',
                    is_active: item.is_active,
                  })
                }}
              >
                Edit
              </button>
              {!item.is_system_role && (
                <button type="button" className="danger-btn" onClick={() => setDeletingRoleId(item.id)}>
                  Delete
                </button>
              )}
            </div>
          ) : (
            <div className="table-actions">
              {!isSuperAdminRole(item) && (
                <button type="button" className="ghost-btn" onClick={() => openPermissionsPanel(item)}>
                  View Permissions
                </button>
              )}
            </div>
          ),
      },
    ],
    [canManage, openPermissionsPanel],
  )

  const handleCreateSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    createMutation.mutate({
      name: createForm.name.trim(),
      description: createForm.description.trim() || undefined,
      is_active: createForm.is_active,
    })
  }

  const handleEditSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingRole) return

    updateMutation.mutate({
      id: editingRole.id,
      payload: {
        name: editForm.name.trim(),
        description: editForm.description.trim() || null,
        is_active: editForm.is_active,
      },
    })
  }

  const handleSavePermissions = () => {
    if (!managingRole) return
    if (isSuperAdminRole(managingRole)) return
    const currentPermIds = managingRole.permissions.map((p) => p.id)
    const newPermIds = Array.from(selectedPermissionIds)
    savePermissionsMutation.mutate({ roleId: managingRole.id, currentPermIds, newPermIds })
  }

  return (
    <section className="page-section">
      <PageHeader title="Roles & Permissions" description="Manage roles and assign permissions for access control." />

      {!canManage && <p className="muted-text">You currently have read-only access for roles.</p>}

      {/* Search + Create */}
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
          placeholder="Search roles..."
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <button type="submit" className="ghost-btn inline-action-btn">Search</button>
        {canManage && (
          <button
            type="button"
            className="primary-btn inline-action-btn"
            onClick={() => {
              setCreateForm(initialCreateForm)
              setIsCreateOpen(true)
            }}
          >
            Create Role
          </button>
        )}
      </form>

      {/* Roles Table */}
      <DataTable columns={columns} data={rolesData?.items ?? []} isLoading={isLoading} tableId="roles" emptyText="No roles found." />
      <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />

      {/* Create Role Dialog */}
      {isCreateOpen && (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label="Create Role">
          <div className="confirm-card form-popup-card">
            <h3>Create Role</h3>
            <p>Add a new role and configure it later with permissions.</p>
            <form className="popup-form" onSubmit={handleCreateSubmit}>
              <input
                type="text"
                placeholder="Role name"
                value={createForm.name}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, name: event.target.value }))}
                required
              />
              <textarea
                placeholder="Description (optional)"
                value={createForm.description}
                onChange={(event) => setCreateForm((prev) => ({ ...prev, description: event.target.value }))}
                rows={2}
              />
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={createForm.is_active}
                  onChange={(event) => setCreateForm((prev) => ({ ...prev, is_active: event.target.checked }))}
                />
                Active
              </label>
              <div className="confirm-actions">
                <button type="button" className="ghost-btn" onClick={() => setIsCreateOpen(false)}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Role Dialog */}
      {editingRole && (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label="Edit Role">
          <div className="confirm-card form-popup-card">
            <h3>Edit Role</h3>
            <p>Update role details for &ldquo;{editingRole.name}&rdquo;.</p>
            <form className="popup-form" onSubmit={handleEditSubmit}>
              <input
                type="text"
                placeholder="Role name"
                value={editForm.name}
                onChange={(event) => setEditForm((prev) => ({ ...prev, name: event.target.value }))}
                required
              />
              <textarea
                placeholder="Description (optional)"
                value={editForm.description}
                onChange={(event) => setEditForm((prev) => ({ ...prev, description: event.target.value }))}
                rows={2}
              />
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={editForm.is_active}
                  onChange={(event) => setEditForm((prev) => ({ ...prev, is_active: event.target.checked }))}
                />
                Active
              </label>
              <div className="confirm-actions">
                <button type="button" className="ghost-btn" onClick={() => { setEditingRole(null); setEditForm(initialEditForm) }}>Cancel</button>
                <button type="submit" className="primary-btn" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deletingRoleId !== null}
        title="Delete Role"
        message="This action cannot be undone. Users with this role will lose their assigned permissions."
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeletingRoleId(null)}
        onConfirm={() => {
          if (deletingRoleId !== null) deleteMutation.mutate(deletingRoleId)
        }}
      />

      {/* Permissions Management Panel */}
      {managingRole && (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label="Manage Permissions">
          <div className="confirm-card permissions-panel">
            <div className="permissions-panel-header">
              <div>
                <h3>Manage Access — {managingRole.name}</h3>
                <p className="muted-text">
                  {selectedPermissionIds.size} of {allPermissions?.length ?? 0} permissions enabled
                </p>
              </div>
              <button
                type="button"
                className="perm-close-btn"
                onClick={() => { setManagingRole(null); setSelectedPermissionIds(new Set()); setPermissionSearch('') }}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <input
              type="text"
              className="search-input permissions-search"
              placeholder="Search sections..."
              value={permissionSearch}
              onChange={(event) => setPermissionSearch(event.target.value)}
            />

            <div className="permissions-grid">
              {permissionsLoading && (
                <div style={{ padding: '2rem', textAlign: 'center', gridColumn: '1 / -1' }}>
                  <p className="muted-text">Loading permissions…</p>
                </div>
              )}
              {permissionsError && (
                <div style={{ padding: '2rem', textAlign: 'center', gridColumn: '1 / -1', color: '#ef4444' }}>
                  <p>Failed to load permissions.</p>
                  <p className="muted-text" style={{ fontSize: '0.8rem', marginTop: '0.5rem' }}>
                    {permissionsErrorObj instanceof Error ? permissionsErrorObj.message : 'Unknown error — check browser console.'}
                  </p>
                </div>
              )}
              {!permissionsLoading && !permissionsError && Object.keys(filteredResources).length === 0 && (
                <div style={{ padding: '2rem', textAlign: 'center', gridColumn: '1 / -1' }}>
                  {allPermissions?.length === 0 ? (
                    <>
                      <p className="muted-text">No permissions exist yet.</p>
                      {canManage && (
                        <button
                          type="button"
                          className="primary-btn"
                          style={{ marginTop: '1rem' }}
                          disabled={seedPermissionsMutation.isPending}
                          onClick={() => seedPermissionsMutation.mutate()}
                        >
                          {seedPermissionsMutation.isPending ? 'Seeding…' : 'Seed Default Permissions'}
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="muted-text">No sections match your search.</p>
                  )}
                </div>
              )}
              {!permissionsLoading && !permissionsError && Object.entries(filteredResources).map(([resource, perms]) => {
                const allChecked = perms.every((p) => selectedPermissionIds.has(p.id))
                const someChecked = perms.some((p) => selectedPermissionIds.has(p.id))
                const meta = resourceMeta[resource] || { icon: Shield, label: resource, color: '#6b7280' }
                const ResourceIcon = meta.icon

                return (
                  <div key={resource} className={`perm-card ${someChecked ? 'perm-card--active' : ''}`}>
                    <div className="perm-card-header">
                      <div className="perm-card-icon" style={{ background: `${meta.color}20`, color: meta.color }}>
                        <ResourceIcon size={18} />
                      </div>
                      <span className="perm-card-title">{meta.label}</span>
                      <button
                        type="button"
                        className={`perm-toggle ${allChecked ? 'perm-toggle--on' : ''}`}
                        onClick={() => toggleResourceGroup(perms)}
                        disabled={!canManage}
                        title={allChecked ? 'Revoke all' : 'Grant all'}
                        aria-label={allChecked ? `Revoke all ${meta.label} permissions` : `Grant all ${meta.label} permissions`}
                      >
                        <span className="perm-toggle-track">
                          <span className="perm-toggle-thumb" />
                        </span>
                      </button>
                    </div>
                    <div className="perm-card-actions">
                      {perms.map((perm) => {
                        const isSelected = selectedPermissionIds.has(perm.id)
                        const ActionIcon = actionIcons[perm.action] || Eye
                        const label = actionLabels[perm.action] || perm.action

                        return (
                          <button
                            key={perm.id}
                            type="button"
                            className={`perm-action-pill ${isSelected ? 'perm-action-pill--on' : ''}`}
                            onClick={() => togglePermission(perm.id)}
                            disabled={!canManage}
                            title={perm.description || perm.name}
                          >
                            <ActionIcon size={13} />
                            <span>{label}</span>
                            {isSelected ? <Eye size={11} className="perm-action-eye" /> : <EyeOff size={11} className="perm-action-eye" />}
                          </button>
                        )
                      })}
                    </div>
                    {someChecked && !allChecked && (
                      <div className="perm-card-hint">
                        Partial access — {perms.filter((p) => selectedPermissionIds.has(p.id)).length} of {perms.length} enabled
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {canManage && !isSuperAdminRole(managingRole) && (
              <div className="confirm-actions permissions-actions">
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => { setManagingRole(null); setSelectedPermissionIds(new Set()); setPermissionSearch('') }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  disabled={savePermissionsMutation.isPending}
                  onClick={handleSavePermissions}
                >
                  {savePermissionsMutation.isPending ? 'Saving...' : 'Save Permissions'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
