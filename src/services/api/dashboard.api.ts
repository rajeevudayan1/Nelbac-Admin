import { listAdminBlogs } from './blogs.api'
import { listCategories } from './categories.api'
import { listAdminOrders } from './orders.api'
import { getOrderStats } from './orders.api'
import { listProducts } from './products.api'
import { listUsers } from './users.api'

export async function getDashboardSummary() {
  const [products, categories, users, orderStats] = await Promise.all([
    listProducts({ page: 1, page_size: 10 }),
    listCategories(),
    listUsers({ page: 1, page_size: 10 }),
    getOrderStats(),
  ])

  return {
    products: products.total,
    categories: categories.length,
    users: users.total,
    totalRevenue: orderStats.total_revenue,
    pendingOrders: orderStats.pending_orders,
  }
}

function monthKey(dateString: string) {
  const date = new Date(dateString)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export async function getDashboardAnalytics() {
  const [ordersResponse, productsResponse, blogsResponse] = await Promise.all([
    listAdminOrders({ page: 1, page_size: 10 }),
    listProducts({ page: 1, page_size: 10 }),
    listAdminBlogs({ page: 1, page_size: 10 }),
  ])

  const monthlyOrdersMap = new Map<string, number>()

  ordersResponse.items.forEach((order) => {
    const key = monthKey(order.created_at)
    monthlyOrdersMap.set(key, (monthlyOrdersMap.get(key) ?? 0) + 1)
  })

  const monthlyOrders = [...monthlyOrdersMap.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(-6)
    .map(([month, count]) => ({ month, count }))

  const topProducts = [...productsResponse.items]
    .sort((left, right) => right.price - left.price)
    .slice(0, 5)
    .map((item) => ({ label: item.name, value: item.price }))

  const topBlogs = [...blogsResponse.items]
    .sort((left, right) => right.views_count - left.views_count)
    .slice(0, 5)
    .map((item) => ({ label: item.title, value: item.views_count }))

  return {
    monthlyOrders,
    topProducts,
    topBlogs,
  }
}
