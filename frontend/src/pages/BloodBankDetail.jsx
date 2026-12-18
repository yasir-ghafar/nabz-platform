import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, errorMessage } from '../api.js'
import {
  Alert,
  ConfirmAction,
  Field,
  PageHeading,
  Panel,
  TextInput,
  primaryButtonClass,
  secondaryButtonClass,
} from '../components/Form.jsx'
import { ActivePill } from '../components/StatusPill.jsx'
import { formatTime } from '../format.js'

function toForm(bank) {
  return {
    name: bank.name ?? '',
    area: bank.area ?? '',
    city: bank.city ?? '',
    latitude: bank.latitude ?? '',
    longitude: bank.longitude ?? '',
    opensAt: bank.opensAt ? String(bank.opensAt).slice(0, 5) : '',
    closesAt: bank.closesAt ? String(bank.closesAt).slice(0, 5) : '',
    is24h: Boolean(bank.is24h),
    isActive: Boolean(bank.isActive),
  }
}

function Fact({ label, children }) {
  return (
    <div className="border-b border-line py-3 last:border-b-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-sm text-ink">{children}</dd>
    </div>
  )
}

function BloodBankDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [record, setRecord] = useState({ id: null, bloodBank: null, error: '' })
  const [form, setForm] = useState(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const loading = record.id !== id
  const bloodBank = loading ? null : record.bloodBank
  const loadError = loading ? '' : record.error

  useEffect(() => {
    let ignore = false

    api(`/blood-banks/${id}`)
      .then((result) => {
        if (ignore) return
        setRecord({ id, bloodBank: result.data, error: '' })
        setForm(toForm(result.data))
      })
      .catch((err) => {
        if (ignore) return
        setRecord({ id, bloodBank: null, error: errorMessage(err) })
      })

    return () => {
      ignore = true
    }
  }, [id])

  function update(field, value) {
    setSaved(false)
    setFormError('')
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function save(event) {
    event.preventDefault()

    const latEmpty = form.latitude === ''
    const lngEmpty = form.longitude === ''
    let latitude = null
    let longitude = null
    if (!latEmpty || !lngEmpty) {
      if (latEmpty !== lngEmpty) {
        setFormError('Latitude and longitude must both be set, or both left blank.')
        return
      }
      latitude = Number(form.latitude)
      longitude = Number(form.longitude)
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        setFormError('Latitude must be a number between -90 and 90.')
        return
      }
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        setFormError('Longitude must be a number between -180 and 180.')
        return
      }
    }

    setSaving(true)
    setFormError('')
    setSaved(false)
    try {
      const body = {
        name: form.name,
        area: form.area,
        city: form.city,
        is24h: form.is24h,
        isActive: form.isActive,
        opensAt: form.is24h ? null : form.opensAt || null,
        closesAt: form.is24h ? null : form.closesAt || null,
        latitude,
        longitude,
      }

      const result = await api(`/blood-banks/${id}`, { method: 'PATCH', body })
      setRecord({ id, bloodBank: result.data, error: '' })
      setForm(toForm(result.data))
      setSaved(true)
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <p className="text-sm text-muted">Loading blood bank…</p>
  }

  if (!bloodBank || !form) {
    return (
      <div className="space-y-4">
        <PageHeading title="Blood bank not found" description="This location is not in Nabz." />
        <Alert>{loadError}</Alert>
        <Link to="/blood-banks" className={`${secondaryButtonClass} inline-block`}>
          Back to blood banks
        </Link>
      </div>
    )
  }

  const coordinates =
    bloodBank.latitude != null && bloodBank.longitude != null
      ? `${bloodBank.latitude}, ${bloodBank.longitude}`
      : '—'

  const hours = bloodBank.is24h
    ? 'Open 24 hours'
    : bloodBank.opensAt && bloodBank.closesAt
      ? `${formatTime(bloodBank.opensAt)} – ${formatTime(bloodBank.closesAt)}`
      : 'Hours not set'

  return (
    <div>
      <PageHeading
        title={bloodBank.name}
        description={`${bloodBank.city}, ${bloodBank.area}`}
        action={
          <Link to="/blood-banks" className={`${secondaryButtonClass} inline-block`}>
            All blood banks
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Panel className="p-5">
          <form onSubmit={save} className="space-y-6">
            <div>
              <h2 className="text-base font-semibold text-ink">Details</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Name">
                  <TextInput
                    required
                    value={form.name}
                    onChange={(event) => update('name', event.target.value)}
                  />
                </Field>
                <Field label="City">
                  <TextInput
                    required
                    value={form.city}
                    onChange={(event) => update('city', event.target.value)}
                  />
                </Field>
                <Field label="Area">
                  <TextInput
                    required
                    value={form.area}
                    onChange={(event) => update('area', event.target.value)}
                  />
                </Field>
                <div />
                <Field label="Latitude">
                  <TextInput
                    inputMode="decimal"
                    value={form.latitude}
                    onChange={(event) => update('latitude', event.target.value)}
                  />
                </Field>
                <Field label="Longitude">
                  <TextInput
                    inputMode="decimal"
                    value={form.longitude}
                    onChange={(event) => update('longitude', event.target.value)}
                  />
                </Field>
                <Field label="Opens at">
                  <TextInput
                    type="time"
                    disabled={form.is24h}
                    value={form.opensAt}
                    onChange={(event) => update('opensAt', event.target.value)}
                  />
                </Field>
                <Field label="Closes at">
                  <TextInput
                    type="time"
                    disabled={form.is24h}
                    value={form.closesAt}
                    onChange={(event) => update('closesAt', event.target.value)}
                  />
                </Field>
              </div>
              <label className="mt-4 flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={form.is24h}
                  onChange={(event) => update('is24h', event.target.checked)}
                  className="size-4 accent-crimson"
                />
                Open 24 hours
              </label>
              <label className="mt-3 flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) => update('isActive', event.target.checked)}
                  className="size-4 accent-crimson"
                />
                Listed as active
              </label>
            </div>

            <Alert>{formError}</Alert>
            <div className="flex items-center gap-3">
              <button type="submit" className={primaryButtonClass} disabled={saving}>
                {saving ? 'Saving…' : 'Save changes'}
              </button>
              {saved ? <p className="text-sm text-success">Saved</p> : null}
            </div>
          </form>
        </Panel>

        <div className="space-y-4">
          <Panel className="px-5">
            <dl>
              <Fact label="Status">
                <ActivePill active={bloodBank.isActive} />
              </Fact>
              <Fact label="Hours">{hours}</Fact>
              <Fact label="Coordinates">{coordinates}</Fact>
            </dl>
          </Panel>

          <Panel className="p-5">
            <h2 className="text-base font-semibold text-ink">Delete blood bank</h2>
            <p className="mt-2 text-sm text-muted">This permanently removes the listing.</p>
            <div className="mt-4">
              <ConfirmAction
                label="Delete blood bank"
                confirmLabel="Delete this blood bank"
                busyLabel="Deleting…"
                onConfirm={async () => {
                  await api(`/blood-banks/${bloodBank.id}`, { method: 'DELETE' })
                  navigate('/blood-banks')
                }}
              />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}

export default BloodBankDetail