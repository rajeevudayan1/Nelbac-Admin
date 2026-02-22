import { useQuery } from '@tanstack/react-query'
import { getMyProfile } from '../../services/api/auth.api'

export function Topbar() {
  const { data } = useQuery({
    queryKey: ['me'],
    queryFn: getMyProfile,
  })

  return (
    <header className="topbar">
      <div>
        <h2>Admin Console</h2>
        <p>Control products, orders, content, and users from one place.</p>
      </div>

      <div className="profile-chip">
        <strong>{data?.full_name || data?.username || 'Admin'}</strong>
        <span>{data?.email ?? 'Not signed in'}</span>
      </div>
    </header>
  )
}
