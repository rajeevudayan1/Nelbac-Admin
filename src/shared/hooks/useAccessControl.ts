import { useQuery } from '@tanstack/react-query'
import { getCurrentUser } from '../../services/api/auth.api'
import type { AdminPermission } from '../auth/accessControl'
import { hasPermission } from '../auth/accessControl'

export function useAccessControl() {
  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: getCurrentUser,
  })

  const user = meQuery.data
  const permissions = user?.permissions ?? null

  return {
    user,
    permissions,
    isLoading: meQuery.isLoading,
    canAccess: (permission: AdminPermission) => hasPermission(user, permissions, permission),
  }
}
