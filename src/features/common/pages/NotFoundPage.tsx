import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="page-section centered">
      <h1>Page not found</h1>
      <p>The page you requested does not exist.</p>
      <Link to="/" className="primary-btn">
        Back to dashboard
      </Link>
    </section>
  )
}
