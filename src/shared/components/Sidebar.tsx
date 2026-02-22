import { LogOut } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { navItems } from '../config/navigation'
import { clearTokens } from '../../services/http/tokenStorage'
import { useAccessControl } from '../hooks/useAccessControl'

export function Sidebar() {
  const { canAccess } = useAccessControl()

  const handleLogout = () => {
    clearTokens()
    window.location.href = '/login'
  }

  return (
    <aside className="sidebar">
      <div className="brand-block">
        <span className="brand-title">NelBac Admin</span>
        <span className="brand-subtitle">E-commerce</span>
      </div>

      <nav className="nav-list">
        {navItems
          .filter((item) => canAccess(item.requiredPermission))
          .map(({ icon: Icon, label, to }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`} end={to === '/'}>
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
          ))}
      </nav>

      <button type="button" className="logout-btn" onClick={handleLogout}>
        <LogOut size={16} />
        <span>Logout</span>
      </button>
    </aside>
  )
}
