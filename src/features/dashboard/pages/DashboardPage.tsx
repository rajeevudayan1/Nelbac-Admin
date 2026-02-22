import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatCard } from '../../../shared/components/StatCard'
import { getDashboardAnalytics } from '../../../services/api/dashboard.api'
import { getDashboardSummary } from '../../../services/api/dashboard.api'

export function DashboardPage() {
  const summaryQuery = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: getDashboardSummary,
  })

  const analyticsQuery = useQuery({
    queryKey: ['dashboard-analytics'],
    queryFn: getDashboardAnalytics,
  })

  const maxOrderCount = Math.max(...(analyticsQuery.data?.monthlyOrders.map((item) => item.count) ?? [1]))
  const maxProductValue = Math.max(...(analyticsQuery.data?.topProducts.map((item) => item.value) ?? [1]))
  const maxBlogViews = Math.max(...(analyticsQuery.data?.topBlogs.map((item) => item.value) ?? [1]))

  return (
    <section className="page-section">
      <PageHeader title="Dashboard" description="Live admin insights from products, users, and order APIs." />

      <div className="stats-grid">
        <StatCard label="Products" value={summaryQuery.isLoading ? '...' : String(summaryQuery.data?.products ?? 0)} />
        <StatCard label="Categories" value={summaryQuery.isLoading ? '...' : String(summaryQuery.data?.categories ?? 0)} />
        <StatCard label="Users" value={summaryQuery.isLoading ? '...' : String(summaryQuery.data?.users ?? 0)} />
        <StatCard label="Revenue" value={summaryQuery.isLoading ? '...' : `₹${(summaryQuery.data?.totalRevenue ?? 0).toFixed(2)}`} />
      </div>

      <div className="info-card">
        <h3>Pending Orders</h3>
        <p>{summaryQuery.isLoading ? 'Loading...' : summaryQuery.data?.pendingOrders ?? 0} orders need attention.</p>
      </div>

      <div className="analytics-grid">
        <div className="info-card">
          <h3>Orders Trend (Last 6 Buckets)</h3>
          {analyticsQuery.data?.monthlyOrders.length ? (
            <ul className="bars-list">
              {analyticsQuery.data.monthlyOrders.map((item) => (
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

        <div className="info-card">
          <h3>Top Products by Price</h3>
          {analyticsQuery.data?.topProducts.length ? (
            <ul className="bars-list">
              {analyticsQuery.data.topProducts.map((item) => (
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

        <div className="info-card">
          <h3>Top Blogs by Views</h3>
          {analyticsQuery.data?.topBlogs.length ? (
            <ul className="bars-list">
              {analyticsQuery.data.topBlogs.map((item) => (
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
      </div>
    </section>
  )
}
