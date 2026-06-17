import type { LucideIcon } from 'lucide-react'
import { Archive, LayoutDashboard, Mail, Package, ReceiptText, Settings, Shield, ShieldUser, SquareStack, TicketPercent, Truck, Users } from 'lucide-react'
import type { AdminPermission } from '../auth/accessControl'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  requiredPermission: AdminPermission
}

export const navItems: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard, requiredPermission: 'dashboard:read' },
  { label: 'Products', to: '/products', icon: Package, requiredPermission: 'products:read' },
  { label: 'Categories', to: '/categories', icon: SquareStack, requiredPermission: 'categories:read' },
  { label: 'Orders', to: '/orders', icon: ReceiptText, requiredPermission: 'orders:read' },
  { label: 'Delivery', to: '/delivery', icon: Truck, requiredPermission: 'delivery:read' },
  { label: 'Admin Users', to: '/users', icon: ShieldUser, requiredPermission: 'users:read' },
  { label: 'Customers', to: '/customers', icon: Users, requiredPermission: 'users:read' },
  { label: 'Roles', to: '/roles', icon: Shield, requiredPermission: 'roles:read' },
  { label: 'Coupons', to: '/coupons', icon: TicketPercent, requiredPermission: 'coupons:read' },
  { label: 'Blogs', to: '/blogs', icon: Archive, requiredPermission: 'blogs:read' },
  { label: 'Email Templates', to: '/email-templates', icon: Mail, requiredPermission: 'email_templates:read' },
  { label: 'Settings', to: '/settings', icon: Settings, requiredPermission: 'settings:read' },
]
