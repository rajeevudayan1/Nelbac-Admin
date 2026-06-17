import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { DataTable } from '../../../shared/components/DataTable'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { useAccessControl } from '../../../shared/hooks/useAccessControl'
import { listAdminOrders } from '../../../services/api/orders.api'
import type { Order } from '../../../shared/types/api'

const columns = [
  { key: 'order', header: 'Order #', cell: (item: Order) => item.order_number },
  { key: 'total', header: 'Total', cell: (item: Order) => `₹${item.total.toFixed(2)}` },
  { key: 'status', header: 'Order Status', cell: (item: Order) => <StatusBadge status={item.status} /> },
  { key: 'payment', header: 'Payment', cell: (item: Order) => <StatusBadge status={item.payment_status} /> },
  { key: 'date', header: 'Created', cell: (item: Order) => new Date(item.created_at).toLocaleDateString() },
]

export function OrdersPage() {
  const navigate = useNavigate()
  const { canAccess } = useAccessControl()
  const canManage = canAccess('orders:write')

  const { data, isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: () => listAdminOrders({ page: 1, page_size: 10 }),
  })

  return (
    <section className="page-section">
      <PageHeader title="Orders" description="Track and manage all store orders from /api/v1/orders/admin/all." />

      {canManage ? (
        <div className="list-controls">
          <button type="button" className="primary-btn inline-action-btn" onClick={() => navigate('/orders/create')}>
            Create Order
          </button>
        </div>
      ) : null}

      <DataTable columns={columns} data={data?.items ?? []} isLoading={isLoading} tableId="orders" emptyText="No orders found." />
    </section>
  )
}
