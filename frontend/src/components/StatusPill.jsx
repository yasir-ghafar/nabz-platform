import { VERIFICATION_OPTIONS } from '../domain.js'

const verificationClass = {
  PENDING: 'bg-rose-muted text-wine',
  ID_CHECKED: 'bg-success-soft text-success',
  REJECTED: 'bg-rose text-emergency',
}

export function VerificationPill({ status }) {
  const option = VERIFICATION_OPTIONS.find((item) => item.value === status)
  const className = verificationClass[status] ?? 'bg-line text-muted'
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>
      {option?.label || status || 'Unknown'}
    </span>
  )
}

export function AvailabilityPill({ available }) {
  if (available) {
    return (
      <span className="inline-flex rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
        Ready
      </span>
    )
  }

  return (
    <span className="inline-flex rounded-full bg-line px-2.5 py-0.5 text-xs font-medium text-muted">
      Resting
    </span>
  )
}

export function BloodType({ type }) {
  return (
    <span className="inline-flex rounded-md bg-rose px-2 py-0.5 text-sm font-semibold text-crimson">
      {type}
    </span>
  )
}

export function ActivePill({ active }) {
  if (active) {
    return (
      <span className="inline-flex rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
        Active
      </span>
    )
  }

  return (
    <span className="inline-flex rounded-full bg-line px-2.5 py-0.5 text-xs font-medium text-muted">
      Inactive
    </span>
  )
}
