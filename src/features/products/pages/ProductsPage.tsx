import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog'
import { DataTable } from '../../../shared/components/DataTable'
import { PaginationControls } from '../../../shared/components/PaginationControls'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { useToast } from '../../../shared/components/ToastProvider'
import { useAccessControl } from '../../../shared/hooks/useAccessControl'
import { deleteProduct, listProducts } from '../../../services/api/products.api'
import type { Product } from '../../../shared/types/api'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'

export function ProductsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const { canAccess } = useAccessControl()
  const [deletingProductId, setDeletingProductId] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'price_desc'>('newest')
  const canManage = canAccess('products:write')

  const { data, isLoading } = useQuery({
    queryKey: ['products', page, search],
    queryFn: () => listProducts({ page, page_size: 10, search: search || undefined }),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  })

  const deleteMutation = useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] })
      setDeletingProductId(null)
      showToast('Product deleted successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to delete product.'), 'error'),
  })

  const columns = useMemo(
    () => [
      { key: 'name', header: 'Product', cell: (item: Product) => item.name },
      { key: 'sku', header: 'SKU', cell: (item: Product) => item.sku },
      { key: 'price', header: 'Price', cell: (item: Product) => `₹${item.price.toFixed(2)}` },
      { key: 'stock', header: 'Stock', cell: (item: Product) => item.stock_quantity },
      { key: 'status', header: 'Status', cell: (item: Product) => <StatusBadge status={item.status} /> },
      {
        key: 'actions',
        header: 'Actions',
        exportable: false,
        cell: (item: Product) => (
          canManage ? (
            <div className="table-actions">
              <button type="button" className="ghost-btn" onClick={() => navigate(`/products/${item.id}/edit`)}>
                Edit
              </button>
              <button type="button" className="danger-btn" onClick={() => setDeletingProductId(item.id)}>
                Delete
              </button>
            </div>
          ) : (
            <span className="muted-text">Read only</span>
          )
        ),
      },
    ],
    [canManage, navigate],
  )

  const sortedProducts = useMemo(() => {
    const items = [...(data?.items ?? [])]

    if (sortBy === 'name_asc') {
      return items.sort((a, b) => a.name.localeCompare(b.name))
    }

    if (sortBy === 'price_desc') {
      return items.sort((a, b) => b.price - a.price)
    }

    if (sortBy === 'oldest') {
      return items.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    }

    return items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }, [data?.items, sortBy])

  return (
    <section className="page-section">
      <PageHeader title="Products" description="Manage catalog inventory from /api/v1/products." />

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
          placeholder="Search products by name or SKU"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <select className="sort-select" value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)}>
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="name_asc">Name A-Z</option>
          <option value="price_desc">Price High-Low</option>
        </select>
        <button type="submit" className="ghost-btn inline-action-btn">
          Search
        </button>
        {canManage ? (
          <button type="button" className="primary-btn inline-action-btn" onClick={() => navigate('/products/create')}>
            Create Product
          </button>
        ) : null}
      </form>

      {!canManage ? <p className="muted-text">You currently have read-only access for products.</p> : null}

      <DataTable columns={columns} data={sortedProducts} isLoading={isLoading} tableId="products" emptyText="No products found." />
      <PaginationControls page={page} totalPages={data?.pages ?? 1} onPageChange={setPage} />

      <ConfirmDialog
        open={deletingProductId !== null}
        title="Delete Product"
        message="This action cannot be undone. Do you want to continue?"
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onCancel={() => setDeletingProductId(null)}
        onConfirm={() => {
          if (deletingProductId !== null) {
            deleteMutation.mutate(deletingProductId)
          }
        }}
      />
    </section>
  )
}
