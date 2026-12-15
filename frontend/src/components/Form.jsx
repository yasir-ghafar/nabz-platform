import { useState } from 'react'
import { errorMessage } from '../api.js'

export const inputClass =
  'w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted focus:border-crimson focus:ring-2 focus:ring-crimson/15'

export const primaryButtonClass =
  'rounded-lg bg-crimson px-4 py-2.5 text-sm font-medium text-surface transition hover:bg-crimson-dark disabled:cursor-not-allowed disabled:opacity-60'

export const secondaryButtonClass =
  'rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-rose disabled:cursor-not-allowed disabled:opacity-60'

export const dangerButtonClass =
  'rounded-lg border border-emergency/30 bg-surface px-4 py-2.5 text-sm font-medium text-emergency transition hover:bg-rose disabled:cursor-not-allowed disabled:opacity-60'

export function Alert({ children }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-lg bg-rose px-3 py-2 text-sm text-emergency">
      {children}
    </p>
  )
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
    </label>
  )
}

export function TextInput(props) {
  return <input className={inputClass} {...props} />
}

export function SelectInput(props) {
  return <select className={inputClass} {...props} />
}

export function TextArea(props) {
  return <textarea className={`${inputClass} min-h-28 resize-y`} {...props} />
}

export function Panel({ children, className = '' }) {
  return (
    <section
      className={`rounded-2xl border border-line bg-surface shadow-[0_16px_40px_-28px_rgba(26,18,20,0.35)] ${className}`}
    >
      {children}
    </section>
  )
}

export function PageHeading({ title, description, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  )
}

export function ConfirmAction({ label, confirmLabel, onConfirm, busyLabel = 'Working…' }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run() {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <button type="button" className={dangerButtonClass} onClick={() => setOpen(true)}>
        {label}
      </button>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={dangerButtonClass} disabled={busy} onClick={run}>
          {busy ? busyLabel : confirmLabel}
        </button>
        <button
          type="button"
          className={secondaryButtonClass}
          disabled={busy}
          onClick={() => setOpen(false)}
        >
          Cancel
        </button>
      </div>
      <Alert>{error}</Alert>
    </div>
  )
}
