import { useQuery } from '@tanstack/react-query'
import { getCurrentUser } from '../../services/api/auth.api'

export function Topbar() {
  const { data } = useQuery({
    queryKey: ['me'],
    queryFn: getCurrentUser,
  })

  const roleLabel = data?.is_superuser ? 'Super Admin' : data?.role ?? null

  return (
    <header className="topbar">
      <div>
        <h2>Admin Console</h2>
        <p>Control products, orders, content, and users from one place.</p>
      </div>

      <div className="profile-chip">
        <strong>{data?.full_name || data?.username || 'Admin'}</strong>
        <span>{roleLabel ? `${roleLabel} · ${data?.email ?? ''}` : data?.email ?? 'Not signed in'}</span>
      </div>
    </header>
  )
}
