import { type FormEvent, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../../shared/components/PageHeader'
import { useToast } from '../../../shared/components/ToastProvider'
import { createAdminOrder } from '../../../services/api/orders.api'
import { listUsers } from '../../../services/api/users.api'
import { listProducts } from '../../../services/api/products.api'
import type { Product, User } from '../../../shared/types/api'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'

const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'] as const
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'] as const
const PAYMENT_METHODS = [
  { value: 'cod', label: 'Cash on Delivery' },
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
]

const initialAddress = {
  full_name: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  city: '',
  state: '',
  postal_code: '',
  country: 'India',
}

interface LineItem {
  product: Product
  quantity: number
}

export function CreateOrderPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showToast } = useToast()

  const [customerSearch, setCustomerSearch] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<User | null>(null)

  const [productSearch, setProductSearch] = useState('')
  const [items, setItems] = useState<LineItem[]>([])

  const [address, setAddress] = useState(initialAddress)
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0].value)
  const [paymentStatus, setPaymentStatus] = useState<(typeof PAYMENT_STATUSES)[number]>('pending')
  const [status, setStatus] = useState<(typeof ORDER_STATUSES)[number]>('pending')
  const [shippingMethod, setShippingMethod] = useState('')
  const [couponCode, setCouponCode] = useState('')
  const [customerNotes, setCustomerNotes] = useState('')
  const [adminNotes, setAdminNotes] = useState('')

  const customersQuery = useQuery({
    queryKey: ['order-create', 'customers', customerSearch],
    queryFn: () => listUsers({ page: 1, page_size: 8, search: customerSearch || undefined }),
    enabled: customerSearch.trim().length >= 2 && !selectedCustomer,
  })

  const productsQuery = useQuery({
    queryKey: ['order-create', 'products', productSearch],
    queryFn: () => listProducts({ page: 1, page_size: 8, search: productSearch || undefined }),
    enabled: productSearch.trim().length >= 2,
  })

  const estimatedSubtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [items],
  )

  const addProduct = (product: Product) => {
    setItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id)
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        )
      }
      return [...prev, { product, quantity: 1 }]
    })
    setProductSearch('')
  }

  const setQuantity = (productId: number, quantity: number) => {
    setItems((prev) =>
      prev.map((item) => (item.product.id === productId ? { ...item, quantity: Math.max(1, quantity) } : item)),
    )
  }

  const removeItem = (productId: number) => {
    setItems((prev) => prev.filter((item) => item.product.id !== productId))
  }

  const mutation = useMutation({
    mutationFn: createAdminOrder,
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      showToast(`Order ${order.order_number} created successfully.`)
      navigate('/orders')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to create order.'), 'error'),
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!selectedCustomer) {
      showToast('Please select a customer.', 'error')
      return
    }
    if (items.length === 0) {
      showToast('Add at least one product to the order.', 'error')
      return
    }
    const required: [string, string][] = [
      ['full name', address.full_name],
      ['phone', address.phone],
      ['address line 1', address.address_line1],
      ['city', address.city],
      ['state', address.state],
      ['postal code', address.postal_code],
    ]
    const missing = required.find(([, value]) => !value.trim())
    if (missing) {
      showToast(`Shipping ${missing[0]} is required.`, 'error')
      return
    }

    mutation.mutate({
      user_id: selectedCustomer.id,
      items: items.map((item) => ({ product_id: item.product.id, quantity: item.quantity })),
      shipping_address: {
        full_name: address.full_name.trim(),
        phone: address.phone.trim(),
        address_line1: address.address_line1.trim(),
        address_line2: address.address_line2.trim() || undefined,
        city: address.city.trim(),
        state: address.state.trim(),
        postal_code: address.postal_code.trim(),
        country: address.country.trim() || undefined,
      },
      payment_method: paymentMethod,
      shipping_method: shippingMethod.trim() || undefined,
      coupon_code: couponCode.trim() || undefined,
      customer_notes: customerNotes.trim() || undefined,
      admin_notes: adminNotes.trim() || undefined,
      status,
      payment_status: paymentStatus,
    })
  }

  return (
    <section className="page-section">
      <PageHeader title="Create Order" description="Create an order on behalf of a customer." />

      <form className="order-form" onSubmit={handleSubmit}>
        {/* Customer */}
        <div className="info-card">
          <h3>Customer</h3>
          {selectedCustomer ? (
            <div className="table-actions" style={{ alignItems: 'center' }}>
              <strong>{selectedCustomer.full_name || selectedCustomer.username}</strong>
              <span className="muted-text" style={{ margin: 0 }}>{selectedCustomer.email}</span>
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  setSelectedCustomer(null)
                  setCustomerSearch('')
                }}
              >
                Change
              </button>
            </div>
          ) : (
            <>
              <input
                type="text"
                className="search-input"
                placeholder="Search customers by name or email (min 2 chars)"
                value={customerSearch}
                onChange={(event) => setCustomerSearch(event.target.value)}
              />
              {customersQuery.isError ? (
                <p className="error-text">{getApiErrorMessage(customersQuery.error, 'Failed to search customers.')}</p>
              ) : null}
              {customersQuery.data?.items.length ? (
                <ul className="search-results">
                  {customersQuery.data.items.map((customer) => (
                    <li key={customer.id}>
                      <button type="button" className="search-result-row" onClick={() => setSelectedCustomer(customer)}>
                        <strong>{customer.full_name || customer.username}</strong>
                        <span className="muted-text" style={{ margin: 0 }}>{customer.email}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : customerSearch.trim().length >= 2 && !customersQuery.isLoading ? (
                <p className="muted-text">No customers found.</p>
              ) : null}
            </>
          )}
        </div>

        {/* Items */}
        <div className="info-card">
          <h3>Items</h3>
          <input
            type="text"
            className="search-input"
            placeholder="Search products to add (min 2 chars)"
            value={productSearch}
            onChange={(event) => setProductSearch(event.target.value)}
          />
          {productsQuery.data?.items.length ? (
            <ul className="search-results">
              {productsQuery.data.items.map((product) => (
                <li key={product.id}>
                  <button type="button" className="search-result-row" onClick={() => addProduct(product)}>
                    <strong>{product.name}</strong>
                    <span className="muted-text" style={{ margin: 0 }}>
                      {product.sku} · ₹{product.price.toFixed(2)} · stock {product.stock_quantity}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {items.length ? (
            <table className="order-items-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Price</th>
                  <th>Qty</th>
                  <th>Subtotal</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.product.id}>
                    <td>{item.product.name}</td>
                    <td>₹{item.product.price.toFixed(2)}</td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        max={item.product.stock_quantity}
                        value={item.quantity}
                        className="qty-input"
                        onChange={(event) => setQuantity(item.product.id, Number(event.target.value))}
                      />
                    </td>
                    <td>₹{(item.product.price * item.quantity).toFixed(2)}</td>
                    <td>
                      <button type="button" className="danger-btn" onClick={() => removeItem(item.product.id)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted-text">No items added yet.</p>
          )}

          <p className="order-subtotal">
            Estimated subtotal: <strong>₹{estimatedSubtotal.toFixed(2)}</strong>
            <span className="muted-text" style={{ margin: 0 }}> (final total incl. coupon/tax is calculated by the server)</span>
          </p>
        </div>

        {/* Shipping address */}
        <div className="info-card">
          <h3>Shipping Address</h3>
          <div className="form-grid">
            <input type="text" placeholder="Full name *" value={address.full_name} onChange={(e) => setAddress((p) => ({ ...p, full_name: e.target.value }))} />
            <input type="text" placeholder="Phone *" value={address.phone} onChange={(e) => setAddress((p) => ({ ...p, phone: e.target.value }))} />
            <input type="text" placeholder="Address line 1 *" value={address.address_line1} onChange={(e) => setAddress((p) => ({ ...p, address_line1: e.target.value }))} />
            <input type="text" placeholder="Address line 2" value={address.address_line2} onChange={(e) => setAddress((p) => ({ ...p, address_line2: e.target.value }))} />
            <input type="text" placeholder="City *" value={address.city} onChange={(e) => setAddress((p) => ({ ...p, city: e.target.value }))} />
            <input type="text" placeholder="State *" value={address.state} onChange={(e) => setAddress((p) => ({ ...p, state: e.target.value }))} />
            <input type="text" placeholder="Postal code *" value={address.postal_code} onChange={(e) => setAddress((p) => ({ ...p, postal_code: e.target.value }))} />
            <input type="text" placeholder="Country" value={address.country} onChange={(e) => setAddress((p) => ({ ...p, country: e.target.value }))} />
          </div>
        </div>

        {/* Order details */}
        <div className="info-card">
          <h3>Order Details</h3>
          <div className="form-grid">
            <label className="field-label">
              Payment method
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                {PAYMENT_METHODS.map((method) => (
                  <option key={method.value} value={method.value}>{method.label}</option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Payment status
              <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as typeof paymentStatus)}>
                {PAYMENT_STATUSES.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </label>
            <label className="field-label">
              Order status
              <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                {ORDER_STATUSES.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </label>
            <input type="text" placeholder="Shipping method (optional)" value={shippingMethod} onChange={(e) => setShippingMethod(e.target.value)} />
            <input type="text" placeholder="Coupon code (optional)" value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} />
          </div>
          <textarea placeholder="Customer notes (optional)" rows={2} value={customerNotes} onChange={(e) => setCustomerNotes(e.target.value)} />
          <textarea placeholder="Admin notes (optional)" rows={2} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} />
        </div>

        <div className="confirm-actions">
          <button type="button" className="ghost-btn" onClick={() => navigate('/orders')}>Cancel</button>
          <button type="submit" className="primary-btn" disabled={mutation.isPending}>
            {mutation.isPending ? 'Creating...' : 'Create Order'}
          </button>
        </div>
      </form>
    </section>
  )
}
