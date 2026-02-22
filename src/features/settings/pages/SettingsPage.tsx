import { PageHeader } from '../../../shared/components/PageHeader'

export function SettingsPage() {
  return (
    <section className="page-section">
      <PageHeader title="Settings" description="Environment and backend connection references for admins." />

      <div className="info-card">
        <h3>Backend</h3>
        <p>Swagger Docs: http://localhost:8000/docs</p>
        <p>Base URL: {import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'}</p>
      </div>
    </section>
  )
}
