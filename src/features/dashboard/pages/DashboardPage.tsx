import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatCard } from '../../../shared/components/StatCard'
import { useAccessControl } from '../../../shared/hooks/useAccessControl'
import { listProducts } from '../../../services/api/products.api'
import { listCategories } from '../../../services/api/categories.api'
import { listUsers } from '../../../services/api/users.api'
import { getOrderStats, listAdminOrders } from '../../../services/api/orders.api'
import { listAdminBlogs } from '../../../services/api/blogs.api'

function monthKey(dateString: string) {
  const date = new Date(dateString)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function DashboardPage() {
  const { canAccess } = useAccessControl()

  const canProducts = canAccess('products:read')
  const canCategories = canAccess('categories:read')
  const canUsers = canAccess('users:read')
  const canOrders = canAccess('orders:read')
  const canBlogs = canAccess('blogs:read')

  // Each query only fires when the user has the matching permission, so we
  // never hit an endpoint that would 403.
  const productsQuery = useQuery({
    queryKey: ['dashboard', 'products'],
    queryFn: () => listProducts({ page: 1, page_size: 10 }),
    enabled: canProducts,
  })

  const categoriesQuery = useQuery({
    queryKey: ['dashboard', 'categories'],
    queryFn: listCategories,
    enabled: canCategories,
  })

  const usersQuery = useQuery({
    queryKey: ['dashboard', 'users'],
    queryFn: () => listUsers({ page: 1, page_size: 10 }),
    enabled: canUsers,
  })

  const orderStatsQuery = useQuery({
    queryKey: ['dashboard', 'order-stats'],
    queryFn: getOrderStats,
    enabled: canOrders,
  })

  const ordersQuery = useQuery({
    queryKey: ['dashboard', 'orders'],
    queryFn: () => listAdminOrders({ page: 1, page_size: 10 }),
    enabled: canOrders,
  })

  const blogsQuery = useQuery({
    queryKey: ['dashboard', 'blogs'],
    queryFn: () => listAdminBlogs({ page: 1, page_size: 10 }),
    enabled: canBlogs,
  })

  const monthlyOrders = useMemo(() => {
    const map = new Map<string, number>()
    ordersQuery.data?.items.forEach((order) => {
      const key = monthKey(order.created_at)
      map.set(key, (map.get(key) ?? 0) + 1)
    })
    return [...map.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .slice(-6)
      .map(([month, count]) => ({ month, count }))
  }, [ordersQuery.data])

  const topProducts = useMemo(
    () =>
      [...(productsQuery.data?.items ?? [])]
        .sort((left, right) => right.price - left.price)
        .slice(0, 5)
        .map((item) => ({ label: item.name, value: item.price })),
    [productsQuery.data],
  )

  const topBlogs = useMemo(
    () =>
      [...(blogsQuery.data?.items ?? [])]
        .sort((left, right) => right.views_count - left.views_count)
        .slice(0, 5)
        .map((item) => ({ label: item.title, value: item.views_count })),
    [blogsQuery.data],
  )

  const maxOrderCount = Math.max(...(monthlyOrders.map((item) => item.count).length ? monthlyOrders.map((item) => item.count) : [1]))
  const maxProductValue = Math.max(...(topProducts.map((item) => item.value).length ? topProducts.map((item) => item.value) : [1]))
  const maxBlogViews = Math.max(...(topBlogs.map((item) => item.value).length ? topBlogs.map((item) => item.value) : [1]))

  const hasAnyStat = canProducts || canCategories || canUsers || canOrders
  const hasAnyChart = canOrders || canProducts || canBlogs

  return (
    <section className="page-section">
      <PageHeader title="Dashboard" description="Live admin insights based on your access." />

      {hasAnyStat ? (
        <div className="stats-grid">
          {canProducts ? (
            <StatCard label="Products" value={productsQuery.isLoading ? '...' : String(productsQuery.data?.total ?? 0)} />
          ) : null}
          {canCategories ? (
            <StatCard label="Categories" value={categoriesQuery.isLoading ? '...' : String(categoriesQuery.data?.length ?? 0)} />
          ) : null}
          {canUsers ? (
            <StatCard label="Users" value={usersQuery.isLoading ? '...' : String(usersQuery.data?.total ?? 0)} />
          ) : null}
          {canOrders ? (
            <StatCard label="Revenue" value={orderStatsQuery.isLoading ? '...' : `₹${(orderStatsQuery.data?.total_revenue ?? 0).toFixed(2)}`} />
          ) : null}
        </div>
      ) : null}

      {canOrders ? (
        <div className="info-card">
          <h3>Pending Orders</h3>
          <p>{orderStatsQuery.isLoading ? 'Loading...' : orderStatsQuery.data?.pending_orders ?? 0} orders need attention.</p>
        </div>
      ) : null}

      {hasAnyChart ? (
        <div className="analytics-grid">
          {canOrders ? (
            <div className="info-card">
              <h3>Orders Trend (Last 6 Buckets)</h3>
              {monthlyOrders.length ? (
                <ul className="bars-list">
                  {monthlyOrders.map((item) => (
                    <li key={item.month}>
                      <span>{item.month}</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(item.count / maxOrderCount) * 100}%` }} />
                      </div>
                      <strong>{item.count}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No trend data available.</p>
              )}
            </div>
          ) : null}

          {canProducts ? (
            <div className="info-card">
              <h3>Top Products by Price</h3>
              {topProducts.length ? (
                <ul className="bars-list">
                  {topProducts.map((item) => (
                    <li key={item.label}>
                      <span>{item.label}</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(item.value / maxProductValue) * 100}%` }} />
                      </div>
                      <strong>₹{item.value.toFixed(2)}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No product data available.</p>
              )}
            </div>
          ) : null}

          {canBlogs ? (
            <div className="info-card">
              <h3>Top Blogs by Views</h3>
              {topBlogs.length ? (
                <ul className="bars-list">
                  {topBlogs.map((item) => (
                    <li key={item.label}>
                      <span>{item.label}</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${(item.value / maxBlogViews) * 100}%` }} />
                      </div>
                      <strong>{item.value}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No blog data available.</p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {!hasAnyStat && !hasAnyChart ? (
        <div className="info-card">
          <p className="muted-text">You don&apos;t have access to any dashboard metrics.</p>
        </div>
      ) : null}
    </section>
  )
}
