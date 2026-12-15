import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, errorMessage } from '../api.js'
import { BLOOD_TYPES, VERIFICATION_OPTIONS } from '../domain.js'
import {
  Alert,
  ConfirmAction,
  Field,
  PageHeading,
  Panel,
  SelectInput,
  TextArea,
  TextInput,
  primaryButtonClass,
  secondaryButtonClass,
} from '../components/Form.jsx'
import { formatDateTime } from '../format.js'

function toForm(donor) {
  return {
    bloodType: donor.bloodType ?? '',
    area: donor.area ?? '',
    city: donor.city ?? '',
    phonePublic: donor.phonePublic ?? '',
    medicalNotes: donor.medicalNotes ?? '',
    latitude: donor.latitude ?? '',
    longitude: donor.longitude ?? '',
    donationCount: String(donor.donationCount ?? 0),
    lastDonatedAt: donor.lastDonatedAt ? String(donor.lastDonatedAt).slice(0, 10) : '',
    isAvailable: Boolean(donor.isAvailable),
    verificationStatus: donor.verificationStatus ?? 'PENDING',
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

function DonorDetail() {
  const { userId } = useParams()
  const navigate = useNavigate()
  const [record, setRecord] = useState({ userId: null, donor: null, error: '' })
  const [form, setForm] = useState(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const loading = record.userId !== userId
  const donor = loading ? null : record.donor
  const loadError = loading ? '' : record.error

  useEffect(() => {
    let ignore = false

    api(`/admin/donors/${userId}`)
      .then((result) => {
        if (ignore) return
        setRecord({ userId, donor: result.data, error: '' })
        setForm(toForm(result.data))
      })
      .catch((err) => {
        if (ignore) return
        setRecord({ userId, donor: null, error: errorMessage(err) })
      })

    return () => {
      ignore = true
    }
  }, [userId])

  function update(field, value) {
    setSaved(false)
    setFormError('')
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function save(event) {
    event.preventDefault()
    const latitude = form.latitude === '' ? null : Number(form.latitude)
    const longitude = form.longitude === '' ? null : Number(form.longitude)
    if ((latitude === null) !== (longitude === null)) {
      setFormError('Latitude and longitude must both be set, or both left blank.')
      return
    }
    if (latitude !== null && !Number.isFinite(latitude)) {
      setFormError('Latitude must be a number.')
      return
    }
    if (longitude !== null && !Number.isFinite(longitude)) {
      setFormError('Longitude must be a number.')
      return
    }
    if (form.donationCount === '' || !Number.isInteger(Number(form.donationCount))) {
      setFormError('Donation count must be a whole number.')
      return
    }

    setSaving(true)
    setFormError('')
    setSaved(false)
    try {
      const result = await api(`/admin/donors/${userId}`, {
        method: 'PATCH',
        body: {
          bloodType: form.bloodType,
          area: form.area,
          city: form.city,
          phonePublic: form.phonePublic,
          medicalNotes: form.medicalNotes,
          latitude,
          longitude,
          donationCount: Number(form.donationCount),
          lastDonatedAt: form.lastDonatedAt || null,
          isAvailable: form.isAvailable,
          verificationStatus: form.verificationStatus,
        },
      })
      setRecord({ userId, donor: result.data, error: '' })
      setForm(toForm(result.data))
      setSaved(true)
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <p className="text-sm text-muted">Loading donor profile…</p>
  }

  if (!donor || !form) {
    return (
      <div className="space-y-4">
        <PageHeading title="Donor profile not found" description="This profile is not in Nabz." />
        <Alert>{loadError}</Alert>
        <Link to="/donors" className={`${secondaryButtonClass} inline-block`}>
          Back to donor profiles
        </Link>
      </div>
    )
  }

  return (
    <div>
      <PageHeading
        title={donor.name || 'Unnamed donor'}
        description={`${donor.city}, ${donor.area}`}
        action={
          <Link to="/donors" className={`${secondaryButtonClass} inline-block`}>
            All profiles
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Panel className="p-5">
          <form onSubmit={save} className="space-y-6">
            <div>
              <h2 className="text-base font-semibold text-ink">Profile</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Blood type">
                  <SelectInput
                    required
                    value={form.bloodType}
                    onChange={(event) => update('bloodType', event.target.value)}
                  >
                    {BLOOD_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label="Verification">
                  <SelectInput
                    value={form.verificationStatus}
                    onChange={(event) => update('verificationStatus', event.target.value)}
                  >
                    {VERIFICATION_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label="Area">
                  <TextInput
                    required
                    value={form.area}
                    onChange={(event) => update('area', event.target.value)}
                  />
                </Field>
                <Field label="City">
                  <TextInput
                    required
                    value={form.city}
                    onChange={(event) => update('city', event.target.value)}
                  />
                </Field>
                <Field label="Public phone">
                  <TextInput
                    type="tel"
                    required
                    value={form.phonePublic}
                    onChange={(event) => update('phonePublic', event.target.value)}
                  />
                </Field>
                <Field label="Donation count">
                  <TextInput
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.donationCount}
                    onChange={(event) => update('donationCount', event.target.value)}
                  />
                </Field>
                <Field label="Last donated">
                  <TextInput
                    type="date"
                    value={form.lastDonatedAt}
                    onChange={(event) => update('lastDonatedAt', event.target.value)}
                  />
                </Field>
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
              </div>
              <div className="mt-4">
                <Field label="Medical notes">
                  <TextArea
                    value={form.medicalNotes}
                    onChange={(event) => update('medicalNotes', event.target.value)}
                  />
                </Field>
              </div>
              <label className="mt-4 flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={form.isAvailable}
                  onChange={(event) => update('isAvailable', event.target.checked)}
                  className="size-4 accent-crimson"
                />
                Ready to donate
              </label>
            </div>

            <Alert>{formError}</Alert>
            <div className="flex items-center gap-3">
              <button type="submit" className={primaryButtonClass} disabled={saving}>
                {saving ? 'Saving…' : 'Save profile'}
              </button>
              {saved ? <p className="text-sm text-success">Saved</p> : null}
            </div>
          </form>
        </Panel>

        <div className="space-y-4">
          <Panel className="px-5">
            <dl>
              <Fact label="Eligible">
                {donor.isEligible ? 'Yes' : 'No'}
                <span className="mt-1 block text-xs text-muted">
                  Ready, and at least 12 weeks since the last donation.
                </span>
              </Fact>
              <Fact label="Next eligible">{formatDateTime(donor.nextEligibleAt)}</Fact>
              <Fact label="Account">
                <Link to={`/users/${donor.userId}`} className="font-medium text-crimson">
                  {donor.email}
                </Link>
              </Fact>
              <Fact label="Account phone">{donor.accountPhone || '—'}</Fact>
              <Fact label="Updated">{formatDateTime(donor.updatedAt)}</Fact>
            </dl>
          </Panel>

          <Panel className="p-5">
            <h2 className="text-base font-semibold text-ink">Delete profile</h2>
            <p className="mt-2 text-sm text-muted">The user account stays. Only this donor profile is removed.</p>
            <div className="mt-4">
              <ConfirmAction
                label="Delete profile"
                confirmLabel="Delete this profile"
                busyLabel="Deleting…"
                onConfirm={async () => {
                  await api(`/admin/donors/${donor.userId}`, { method: 'DELETE' })
                  navigate('/donors')
                }}
              />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}

export default DonorDetail
