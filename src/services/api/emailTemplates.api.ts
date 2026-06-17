import type { EmailTemplate } from '../../shared/types/api'
import { apiClient } from '../http/client'

interface EmailTemplateListResponse {
  items: EmailTemplate[]
  total: number
}

export async function listEmailTemplates() {
  const { data } = await apiClient.get<EmailTemplateListResponse>('/api/v1/email-templates')
  return data
}

export async function getEmailTemplate(templateKey: string) {
  const { data } = await apiClient.get<EmailTemplate>(`/api/v1/email-templates/${templateKey}`)
  return data
}

export interface EmailTemplateUpdatePayload {
  name?: string
  description?: string
  subject?: string
  body_html?: string
  is_active?: boolean
}

export async function updateEmailTemplate(templateKey: string, payload: EmailTemplateUpdatePayload) {
  const { data } = await apiClient.put<EmailTemplate>(`/api/v1/email-templates/${templateKey}`, payload)
  return data
}
