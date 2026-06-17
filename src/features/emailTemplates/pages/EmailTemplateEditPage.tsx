import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '../../../shared/components/PageHeader'
import { useToast } from '../../../shared/components/ToastProvider'
import { getEmailTemplate, updateEmailTemplate } from '../../../services/api/emailTemplates.api'
import { getApiErrorMessage } from '../../../shared/utils/getApiErrorMessage'

const TEMPLATE_VARIABLES: Record<string, string[]> = {
  welcome: ['{{username}}', '{{store_url}}'],
  email_verification: ['{{username}}', '{{verification_url}}'],
  password_reset: ['{{username}}', '{{reset_url}}'],
  order_confirmation: ['{{username}}', '{{order_number}}', '{{order_date}}', '{{order_total}}', '{{delivery_address}}', '{{order_url}}'],
  order_status_update: ['{{username}}', '{{order_number}}', '{{new_status}}', '{{status_message}}', '{{order_url}}'],
}

type Tab = 'editor' | 'preview'

export function EmailTemplateEditPage() {
  const { templateKey } = useParams<{ templateKey: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState<Tab>('editor')

  const [form, setForm] = useState({
    name: '',
    description: '',
    subject: '',
    body_html: '',
    is_active: true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isFormReady, setIsFormReady] = useState(false)

  const { data: template, isLoading } = useQuery({
    queryKey: ['email-template', templateKey],
    queryFn: () => getEmailTemplate(templateKey!),
    enabled: !!templateKey,
  })

  useEffect(() => {
    if (template && !isFormReady) {
      setForm({
        name: template.name,
        description: template.description ?? '',
        subject: template.subject,
        body_html: template.body_html,
        is_active: template.is_active,
      })
      setIsFormReady(true)
    }
  }, [template, isFormReady])

  const updateMutation = useMutation({
    mutationFn: () => updateEmailTemplate(templateKey!, {
      name: form.name,
      description: form.description || undefined,
      subject: form.subject,
      body_html: form.body_html,
      is_active: form.is_active,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-templates'] })
      queryClient.invalidateQueries({ queryKey: ['email-template', templateKey] })
      showToast('Email template saved successfully.')
      navigate('/email-templates')
    },
    onError: (error) => showToast(getApiErrorMessage(error, 'Failed to save email template.'), 'error'),
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: Record<string, string> = {}

    if (form.name.trim().length < 2) {
      nextErrors.name = 'Name must be at least 2 characters.'
    }

    if (form.subject.trim().length < 2) {
      nextErrors.subject = 'Subject must be at least 2 characters.'
    }

    if (form.body_html.trim().length < 10) {
      nextErrors.body_html = 'Body HTML must be at least 10 characters.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      showToast('Please fix form errors before submitting.', 'error')
      return
    }

    updateMutation.mutate()
  }

  if (isLoading) {
    return <section className="page-section">Loading template...</section>
  }

  if (!template) {
    return <section className="page-section">Email template not found.</section>
  }

  const availableVars = TEMPLATE_VARIABLES[template.template_key] ?? []

  return (
    <section className="page-section">
      <PageHeader
        title={`Edit: ${template.name}`}
        description={`Template key: ${template.template_key}`}
      />

      <form className="blog-create-form" onSubmit={handleSubmit}>

        {availableVars.length > 0 ? (
          <div style={{ background: 'rgba(12, 19, 35, 0.5)', border: '1px solid var(--line)', borderRadius: '8px', padding: '12px 16px', marginBottom: '8px' }}>
            <strong style={{ fontSize: '13px', display: 'block', marginBottom: '8px', color: 'var(--text-main)' }}>Available variables:</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {availableVars.map((v) => (
                <code
                  key={v}
                  style={{
                    fontSize: '12px',
                    fontFamily: 'var(--font-mono)',
                    background: 'rgba(47, 141, 255, 0.15)',
                    color: 'var(--accent-warm)',
                    border: '1px solid rgba(47, 141, 255, 0.25)',
                    padding: '3px 9px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                  title="Click to copy"
                  onClick={() => {
                    navigator.clipboard.writeText(v).catch(() => {})
                    showToast(`Copied ${v}`)
                  }}
                >
                  {v}
                </code>
              ))}
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px', marginBottom: 0 }}>
              Use these placeholders in the subject or body — they are replaced with real values when the email is sent.
            </p>
          </div>
        ) : null}

        <label htmlFor="name">Template Name</label>
        <input
          id="name"
          type="text"
          value={form.name}
          className={errors.name ? 'input-error' : ''}
          onChange={(e) => {
            setForm((p) => ({ ...p, name: e.target.value }))
            setErrors((p) => ({ ...p, name: '' }))
          }}
          required
        />
        {errors.name ? <span className="field-error">{errors.name}</span> : null}

        <label htmlFor="description">Description</label>
        <input
          id="description"
          type="text"
          placeholder="Short note about when this email is sent"
          value={form.description}
          onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
        />

        <label htmlFor="subject">Email Subject</label>
        <input
          id="subject"
          type="text"
          placeholder="e.g. Welcome to NelBac, {{username}}!"
          value={form.subject}
          className={errors.subject ? 'input-error' : ''}
          onChange={(e) => {
            setForm((p) => ({ ...p, subject: e.target.value }))
            setErrors((p) => ({ ...p, subject: '' }))
          }}
          required
        />
        {errors.subject ? <span className="field-error">{errors.subject}</span> : null}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
          <label style={{ margin: 0 }}>Body HTML</label>
          <div style={{ display: 'flex', gap: '4px' }}>
            <button
              type="button"
              className={activeTab === 'editor' ? 'primary-btn' : 'ghost-btn'}
              style={{ padding: '4px 12px', fontSize: '13px' }}
              onClick={() => setActiveTab('editor')}
            >
              Editor
            </button>
            <button
              type="button"
              className={activeTab === 'preview' ? 'primary-btn' : 'ghost-btn'}
              style={{ padding: '4px 12px', fontSize: '13px' }}
              onClick={() => setActiveTab('preview')}
            >
              Preview
            </button>
          </div>
        </div>

        {activeTab === 'editor' ? (
          <>
            <textarea
              id="body_html"
              value={form.body_html}
              className={errors.body_html ? 'input-error' : ''}
              style={{ fontFamily: 'monospace', fontSize: '13px', minHeight: '400px', resize: 'vertical' }}
              onChange={(e) => {
                setForm((p) => ({ ...p, body_html: e.target.value }))
                setErrors((p) => ({ ...p, body_html: '' }))
              }}
              spellCheck={false}
            />
            {errors.body_html ? <span className="field-error">{errors.body_html}</span> : null}
          </>
        ) : (
          <div
            style={{
              border: '1px solid var(--line)',
              borderRadius: '6px',
              minHeight: '400px',
              background: '#fff',   /* intentionally white — email renders on white */
              overflow: 'hidden',
            }}
          >
            <iframe
              title="Email Preview"
              srcDoc={form.body_html}
              style={{ width: '100%', minHeight: '400px', border: 'none', display: 'block' }}
              sandbox="allow-same-origin"
            />
          </div>
        )}

        <label className="inline-check" style={{ marginTop: '8px' }}>
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
          />
          Template is active (emails will be sent using this template)
        </label>

        <div className="form-actions">
          <button type="submit" className="primary-btn" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? 'Saving...' : 'Save Template'}
          </button>
          <button type="button" className="ghost-btn" onClick={() => navigate('/email-templates')}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}
