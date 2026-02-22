import { Link } from 'react-router-dom'

export function AccessDeniedPage() {
  return (
    <section className="page-section centered">
      <h1>Access denied</h1>
      <p>You do not have permission to view this section.</p>
      <Link to="/" className="primary-btn">
        Back to dashboard
      </Link>
    </section>
  )
}
