import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { DataTable } from '../../../shared/components/DataTable'
import { PaginationControls } from '../../../shared/components/PaginationControls'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { listUsers } from '../../../services/api/users.api'
import type { User } from '../../../shared/types/api'

const columns = [
  { key: 'name', header: 'Customer', cell: (item: User) => item.full_name || item.username },
  { key: 'email', header: 'Email', cell: (item: User) => item.email },
  { key: 'verify', header: 'Verified', cell: (item: User) => <StatusBadge status={item.is_verified ? 'verified' : 'pending'} /> },
  { key: 'active', header: 'Active', cell: (item: User) => <StatusBadge status={item.is_active ? 'active' : 'inactive'} /> },
]

export function CustomersPage() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 10

  const { data, isLoading } = useQuery({
    queryKey: ['customers', search],
    queryFn: () => listUsers({ page: 1, page_size: 10, search: search || undefined }),
  })

  const customers = useMemo(() => (data?.items ?? []).filter((user) => !user.is_admin && !user.role_id), [data?.items])
  const totalPages = Math.max(1, Math.ceil(customers.length / pageSize))

  const paginatedCustomers = useMemo(() => {
    const startIndex = (page - 1) * pageSize
    return customers.slice(startIndex, startIndex + pageSize)
  }, [customers, page])

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages)
    }
  }, [page, totalPages])

  return (
    <section className="page-section">
      <PageHeader title="Customers" description="Customer accounts listed separately from admin users." />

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
          placeholder="Search customers"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <button type="submit" className="ghost-btn inline-action-btn">
          Search
        </button>
      </form>

      <DataTable columns={columns} data={paginatedCustomers} isLoading={isLoading} tableId="customers" emptyText="No customers found." />
      <PaginationControls page={page} totalPages={totalPages} onPageChange={setPage} />
    </section>
  )
}
