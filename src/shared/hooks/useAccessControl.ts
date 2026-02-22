import { useQuery } from '@tanstack/react-query'
import { getMyProfile } from '../../services/api/auth.api'
import { getRolePermissions } from '../../services/api/roles.api'
import type { AdminPermission } from '../auth/accessControl'
import { hasPermission } from '../auth/accessControl'

export function useAccessControl() {
  const profileQuery = useQuery({
    queryKey: ['me'],
    queryFn: getMyProfile,
  })

  const permissionsQuery = useQuery({
    queryKey: ['role-permissions', profileQuery.data?.role_id],
    queryFn: () => getRolePermissions(profileQuery.data!.role_id as number),
    enabled: Boolean(profileQuery.data?.role_id),
  })

  const permissions = permissionsQuery.isError ? null : (permissionsQuery.data ?? null)

  return {
    user: profileQuery.data,
    permissions,
    isLoading: profileQuery.isLoading || permissionsQuery.isLoading,
    canAccess: (permission: AdminPermission) => hasPermission(profileQuery.data, permissions, permission),
  }
}
