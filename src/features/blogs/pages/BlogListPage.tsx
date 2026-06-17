import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { DataTable } from '../../../shared/components/DataTable'
import { PaginationControls } from '../../../shared/components/PaginationControls'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { listAdminBlogs, publishBlog, unpublishBlog } from '../../../services/api/blogs.api'
import type { Blog } from '../../../shared/types/api'
import { useMemo, useState } from 'react'
import { useAccessControl } from '../../../shared/hooks/useAccessControl'
import { useToast } from '../../../shared/components/ToastProvider'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'

export function BlogListPage() {
  const { canAccess } = useAccessControl()
  const { showToast } = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title_asc' | 'views_desc'>('newest')

  const publishMutation = useMutation({
    mutationFn: publishBlog,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blogs'] })
      showToast('Blog published successfully.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to publish blog.'), 'error'),
  })

  const unpublishMutation = useMutation({
    mutationFn: unpublishBlog,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['blogs'] })
      showToast('Blog moved to draft.')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to unpublish blog.'), 'error'),
  })

  const { data, isLoading } = useQuery({
    queryKey: ['blogs', page, search],
    queryFn: () => listAdminBlogs({ page, page_size: 10, search: search || undefined }),
  })

  const sortedBlogs = useMemo(() => {
    const items = [...(data?.items ?? [])]

    if (sortBy === 'title_asc') {
      return items.sort((a, b) => a.title.localeCompare(b.title))
    }

    if (sortBy === 'views_desc') {
      return items.sort((a, b) => b.views_count - a.views_count)
    }

    if (sortBy === 'oldest') {
      return items.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    }

    return items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }, [data?.items, sortBy])

  const columns = useMemo(
    () => [
      { key: 'title', header: 'Title', cell: (item: Blog) => item.title },
      { key: 'slug', header: 'Slug', cell: (item: Blog) => item.slug },
      { key: 'status', header: 'Status', cell: (item: Blog) => <StatusBadge status={item.status} /> },
      { key: 'views', header: 'Views', cell: (item: Blog) => item.views_count },
      {
        key: 'actions',
        header: 'Actions',
        exportable: false,
        hideable: false,
        cell: (item: Blog) => {
          if (!canAccess('blogs:write')) {
            return null
          }

          const isPending = publishMutation.isPending || unpublishMutation.isPending

          return (
            <div className="table-actions">
              <Link to={`/blogs/${item.id}/edit`} className="ghost-btn">
                Edit
              </Link>
              {item.status === 'published' ? (
                <button
                  type="button"
                  className="ghost-btn"
                  disabled={isPending}
                  onClick={() => unpublishMutation.mutate(item.id)}
                >
                  Unpublish
                </button>
              ) : (
                <button
                  type="button"
                  className="ghost-btn"
                  disabled={isPending}
                  onClick={() => publishMutation.mutate(item.id)}
                >
                  Publish
                </button>
              )}
            </div>
          )
        },
      },
    ],
    [canAccess, publishMutation.isPending, publishMutation.mutate, unpublishMutation.isPending, unpublishMutation.mutate],
  )

  return (
    <section className="page-section">
      <PageHeader title="Blogs" description="Listing page for branding/blog content via /api/v1/blogs/admin." />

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
          placeholder="Search blogs by title"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <select className="sort-select" value={sortBy} onChange={(event) => setSortBy(event.target.value as typeof sortBy)}>
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="title_asc">Title A-Z</option>
          <option value="views_desc">Most Viewed</option>
        </select>
        <button type="submit" className="ghost-btn inline-action-btn">
          Search
        </button>
        {canAccess('blogs:write') ? (
          <Link to="/blogs/create" className="primary-btn inline-action-btn">
            Create New Blog
          </Link>
        ) : null}
      </form>

      <DataTable columns={columns} data={sortedBlogs} isLoading={isLoading} tableId="blogs" emptyText="No blogs found." />
      <PaginationControls page={page} totalPages={data?.pages ?? 1} onPageChange={setPage} />
    </section>
  )
}
