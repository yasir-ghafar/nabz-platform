export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function formatTime(value) {
  if (!value) return '—'
  const match = String(value).match(/^(\d{2}):(\d{2})/)
  if (!match) return String(value)
  const date = new Date(1970, 0, 1, Number(match[1]), Number(match[2]))
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}
