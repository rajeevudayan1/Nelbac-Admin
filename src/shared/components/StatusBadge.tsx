interface StatusBadgeProps {
  status: string
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const normalizedStatus = status.toLowerCase()
  const toneClass =
    normalizedStatus === 'active' || normalizedStatus === 'published' || normalizedStatus === 'paid'
      ? 'ok'
      : normalizedStatus === 'pending' || normalizedStatus === 'processing'
        ? 'warn'
        : 'muted'

  return <span className={`status-badge ${toneClass}`}>{status.replace('_', ' ')}</span>
}
