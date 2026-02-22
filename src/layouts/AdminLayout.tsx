import { Outlet } from 'react-router-dom'
import { Sidebar } from '../shared/components/Sidebar'
import { Topbar } from '../shared/components/Topbar'

export function AdminLayout() {
  return (
    <div className="app-shell">
      <Sidebar />
      <div className="content-shell">
        <Topbar />
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
