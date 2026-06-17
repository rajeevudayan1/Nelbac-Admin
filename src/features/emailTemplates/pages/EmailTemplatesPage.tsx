import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { PageHeader } from '../../../shared/components/PageHeader'
import { StatusBadge } from '../../../shared/components/StatusBadge'
import { listEmailTemplates } from '../../../services/api/emailTemplates.api'
import type { EmailTemplate } from '../../../shared/types/api'
import { useAccessControl } from '../../../shared/hooks/useAccessControl'

const TEMPLATE_ICONS: Record<string, string> = {
  welcome: '👋',
  email_verification: '✉️',
  password_reset: '🔐',
  order_confirmation: '🎊',
  order_status_update: '🚚',
}

const TEMPLATE_VARIABLES: Record<string, string[]> = {
  welcome: ['{{username}}', '{{store_url}}'],
  email_verification: ['{{username}}', '{{verification_url}}'],
  password_reset: ['{{username}}', '{{reset_url}}'],
  order_confirmation: ['{{username}}', '{{order_number}}', '{{order_date}}', '{{order_total}}', '{{delivery_address}}', '{{order_url}}'],
  order_status_update: ['{{username}}', '{{order_number}}', '{{new_status}}', '{{status_message}}', '{{order_url}}'],
}

function PreviewModal({ template, onClose }: { template: EmailTemplate; onClose: () => void }) {
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(2, 6, 23, 0.75)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '24px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--bg-elevated-2)',
          border: '1px solid var(--line-strong)',
          borderRadius: '12px',
          width: '100%', maxWidth: '700px',
          maxHeight: '90vh', overflow: 'hidden',
          display: 'flex', flexDirection: 'column',
          boxShadow: 'var(--shadow-panel)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal header */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--line)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '18px' }}>{TEMPLATE_ICONS[template.template_key] ?? '📧'}</span>
            <strong style={{ fontSize: '15px', color: 'var(--text-main)' }}>{template.name}</strong>
            <code style={{
              fontSize: '11px',
              background: 'rgba(34, 240, 210, 0.12)',
              color: 'var(--accent)',
              padding: '2px 8px',
              borderRadius: '4px',
              fontFamily: 'var(--font-mono)',
            }}>
              {template.template_key}
            </code>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none', border: 'none',
              fontSize: '22px', cursor: 'pointer',
              color: 'var(--text-muted)', lineHeight: 1,
            }}
          >
            &times;
          </button>
        </div>

        {/* Subject */}
        <div style={{
          padding: '10px 20px',
          background: 'rgba(12, 19, 35, 0.6)',
          borderBottom: '1px solid var(--line)',
          fontSize: '13px',
        }}>
          <span style={{ color: 'var(--text-muted)' }}>Subject: </span>
          <strong style={{ color: 'var(--text-main)' }}>{template.subject}</strong>
        </div>

        {/* HTML preview — white background intentional here since email renders on white */}
        <div style={{ flex: 1, overflow: 'auto', background: '#fff' }}>
          <iframe
            title={`Preview: ${template.name}`}
            srcDoc={template.body_html}
            style={{ width: '100%', minHeight: '500px', border: 'none', display: 'block' }}
            sandbox="allow-same-origin"
          />
        </div>
      </div>
    </div>
  )
}

export function EmailTemplatesPage() {
  const { canAccess } = useAccessControl()
  const [previewTemplate, setPreviewTemplate] = useState<EmailTemplate | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['email-templates'],
    queryFn: listEmailTemplates,
  })

  const templates = data?.items ?? []

  return (
    <section className="page-section">
      <PageHeader
        title="Email Templates"
        description="Manage HTML templates for system-sent emails. Variables like {{username}} are replaced with real data when emails are sent."
      />

      {isLoading ? (
        <p style={{ color: 'var(--text-muted)', padding: '24px 0' }}>Loading templates...</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' }}>
          {templates.map((template) => (
            <div
              key={template.template_key}
              style={{
                border: '1px solid var(--line)',
                borderRadius: '10px',
                overflow: 'hidden',
                background: 'var(--bg-soft)',
              }}
            >
              {/* Main row */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px', padding: '18px 20px' }}>

                {/* Icon bubble */}
                <div style={{
                  width: '44px', height: '44px',
                  borderRadius: '8px',
                  background: 'rgba(34, 240, 210, 0.1)',
                  border: '1px solid rgba(34, 240, 210, 0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '20px', flexShrink: 0,
                }}>
                  {TEMPLATE_ICONS[template.template_key] ?? '📧'}
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>

                  {/* Title row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '5px' }}>
                    <strong style={{ fontSize: '14px', color: 'var(--text-main)' }}>{template.name}</strong>
                    <code style={{
                      fontSize: '11px',
                      fontFamily: 'var(--font-mono)',
                      background: 'rgba(34, 240, 210, 0.1)',
                      color: 'var(--accent)',
                      padding: '2px 7px',
                      borderRadius: '4px',
                    }}>
                      {template.template_key}
                    </code>
                    <StatusBadge status={template.is_active ? 'active' : 'inactive'} />
                  </div>

                  {/* Description */}
                  {template.description ? (
                    <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 7px', lineHeight: 1.5 }}>
                      {template.description}
                    </p>
                  ) : null}

                  {/* Subject */}
                  <div style={{ fontSize: '13px', color: 'var(--text-main)', marginBottom: '8px', lineHeight: 1.4 }}>
                    <span style={{ color: 'var(--text-muted)', marginRight: '4px' }}>Subject:</span>
                    {template.subject}
                  </div>

                  {/* Variable chips */}
                  {TEMPLATE_VARIABLES[template.template_key]?.length ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {TEMPLATE_VARIABLES[template.template_key].map((v) => (
                        <code
                          key={v}
                          style={{
                            fontSize: '11px',
                            fontFamily: 'var(--font-mono)',
                            background: 'rgba(47, 141, 255, 0.15)',
                            color: 'var(--accent-warm)',
                            padding: '2px 7px',
                            borderRadius: '4px',
                            border: '1px solid rgba(47, 141, 255, 0.25)',
                          }}
                        >
                          {v}
                        </code>
                      ))}
                    </div>
                  ) : null}
                </div>

                {/* Action buttons */}
                <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                  <button
                    type="button"
                    className="ghost-btn"
                    onClick={() => setPreviewTemplate(template)}
                  >
                    Preview
                  </button>
                  {canAccess('email_templates:write') ? (
                    <Link to={`/email-templates/${template.template_key}/edit`} className="ghost-btn">
                      Edit
                    </Link>
                  ) : null}
                </div>
              </div>

              {/* HTML snippet bar */}
              <div style={{
                padding: '8px 20px',
                borderTop: '1px solid var(--line)',
                background: 'rgba(12, 19, 35, 0.45)',
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                color: 'var(--text-muted)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                opacity: 0.7,
              }}>
                {template.body_html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)}…
              </div>
            </div>
          ))}

          {templates.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '48px 0' }}>
              No email templates found.
            </p>
          ) : null}
        </div>
      )}

      {previewTemplate ? (
        <PreviewModal template={previewTemplate} onClose={() => setPreviewTemplate(null)} />
      ) : null}
    </section>
  )
}
