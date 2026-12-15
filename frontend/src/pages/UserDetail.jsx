import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, errorMessage } from '../api.js'
import { BLOOD_TYPES } from '../domain.js'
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
import { AvailabilityPill, BloodType, VerificationPill } from '../components/StatusPill.jsx'
import { formatDate } from '../format.js'

const emptyDonor = { bloodType: '', area: '', city: '', phone: '', notes: '' }

function UserDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [record, setRecord] = useState({ id: null, user: null, error: '' })
  const [account, setAccount] = useState(null)
  const [donorForm, setDonorForm] = useState(emptyDonor)
  const [formError, setFormError] = useState('')
  const [donorError, setDonorError] = useState('')
  const [saving, setSaving] = useState(false)
  const [creatingDonor, setCreatingDonor] = useState(false)
  const [saved, setSaved] = useState(false)
  const loading = record.id !== id
  const user = loading ? null : record.user
  const loadError = loading ? '' : record.error

  useEffect(() => {
    let ignore = false

    api(`/admin/users/${id}`)
      .then((result) => {
        if (ignore) return
        setRecord({ id, user: result.data, error: '' })
        setAccount({
          name: result.data.name,
          email: result.data.email,
          phone: result.data.phone,
          password: '',
        })
        setDonorForm({ ...emptyDonor, phone: result.data.phone })
      })
      .catch((err) => {
        if (ignore) return
        setRecord({ id, user: null, error: errorMessage(err) })
      })

    return () => {
      ignore = true
    }
  }, [id])

  function updateAccount(field, value) {
    setSaved(false)
    setFormError('')
    setAccount((current) => ({ ...current, [field]: value }))
  }

  function updateDonor(field, value) {
    setDonorError('')
    setDonorForm((current) => ({ ...current, [field]: value }))
  }

  async function saveAccount(event) {
    event.preventDefault()
    setSaving(true)
    setFormError('')
    setSaved(false)
    try {
      const result = await api(`/admin/users/${id}`, {
        method: 'PATCH',
        body: {
          name: account.name,
          email: account.email,
          phone: account.phone,
          ...(account.password ? { password: account.password } : {}),
        },
      })
      setRecord({ id, user: result.data, error: '' })
      setAccount({
        name: result.data.name,
        email: result.data.email,
        phone: result.data.phone,
        password: '',
      })
      setSaved(true)
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function createDonor(event) {
    event.preventDefault()
    setCreatingDonor(true)
    setDonorError('')
    try {
      const result = await api('/admin/donors', {
        method: 'POST',
        body: {
          userId: user.id,
          bloodType: donorForm.bloodType,
          area: donorForm.area,
          city: donorForm.city,
          phone: donorForm.phone,
          notes: donorForm.notes,
        },
      })
      navigate(`/donors/${result.data.userId}`)
    } catch (err) {
      setDonorError(errorMessage(err))
      setCreatingDonor(false)
    }
  }

  if (loading) {
    return <p className="text-sm text-muted">Loading user…</p>
  }

  if (!user) {
    return (
      <div className="space-y-4">
        <PageHeading title="User not found" description="This account is not in Nabz." />
        <Alert>{loadError}</Alert>
        <Link to="/users" className={`${secondaryButtonClass} inline-block`}>
          Back to users
        </Link>
      </div>
    )
  }

  return (
    <div>
      <PageHeading
        title={user.name}
        description={`Joined ${formatDate(user.createdAt)}`}
        action={
          <Link to="/users" className={`${secondaryButtonClass} inline-block`}>
            All users
          </Link>
        }
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel className="p-5">
          <h2 className="text-base font-semibold text-ink">Account</h2>
          <form onSubmit={saveAccount} className="mt-4 space-y-4">
            <Field label="Name">
              <TextInput
                required
                value={account.name}
                onChange={(event) => updateAccount('name', event.target.value)}
              />
            </Field>
            <Field label="Email">
              <TextInput
                type="email"
                required
                value={account.email}
                autoComplete="off"
                onChange={(event) => updateAccount('email', event.target.value)}
              />
            </Field>
            <Field label="Phone">
              <TextInput
                type="tel"
                required
                value={account.phone}
                onChange={(event) => updateAccount('phone', event.target.value)}
              />
            </Field>
            <Field label="New password">
              <TextInput
                type="password"
                minLength={6}
                value={account.password}
                autoComplete="new-password"
                placeholder="Leave blank to keep the current password"
                onChange={(event) => updateAccount('password', event.target.value)}
              />
            </Field>
            <Alert>{formError}</Alert>
            <div className="flex items-center gap-3">
              <button type="submit" className={primaryButtonClass} disabled={saving}>
                {saving ? 'Saving…' : 'Save account'}
              </button>
              {saved ? <p className="text-sm text-success">Saved</p> : null}
            </div>
          </form>
        </Panel>

        <div className="space-y-4">
          <Panel className="p-5">
            <h2 className="text-base font-semibold text-ink">Donor profile</h2>
            {user.donor ? (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <BloodType type={user.donor.bloodType} />
                  <VerificationPill status={user.donor.verificationStatus} />
                  <AvailabilityPill available={user.donor.isAvailable} />
                </div>
                <p className="text-sm text-muted">
                  {user.donor.city}, {user.donor.area}
                </p>
                <p className="text-sm text-muted">{user.donor.donationCount} donations</p>
                <Link
                  to={`/donors/${user.id}`}
                  className={`${primaryButtonClass} inline-block`}
                >
                  Open profile
                </Link>
              </div>
            ) : (
              <form onSubmit={createDonor} className="mt-4 space-y-4">
                <p className="text-sm text-muted">This account is not a donor yet.</p>
                <Field label="Blood type">
                  <SelectInput
                    required
                    value={donorForm.bloodType}
                    onChange={(event) => updateDonor('bloodType', event.target.value)}
                  >
                    <option value="" disabled>
                      Select
                    </option>
                    {BLOOD_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
                <Field label="Area">
                  <TextInput
                    required
                    value={donorForm.area}
                    onChange={(event) => updateDonor('area', event.target.value)}
                  />
                </Field>
                <Field label="City">
                  <TextInput
                    required
                    value={donorForm.city}
                    onChange={(event) => updateDonor('city', event.target.value)}
                  />
                </Field>
                <Field label="Public phone">
                  <TextInput
                    type="tel"
                    required
                    value={donorForm.phone}
                    onChange={(event) => updateDonor('phone', event.target.value)}
                  />
                </Field>
                <Field label="Medical notes">
                  <TextArea
                    value={donorForm.notes}
                    onChange={(event) => updateDonor('notes', event.target.value)}
                  />
                </Field>
                <Alert>{donorError}</Alert>
                <button type="submit" className={primaryButtonClass} disabled={creatingDonor}>
                  {creatingDonor ? 'Creating…' : 'Create donor profile'}
                </button>
              </form>
            )}
          </Panel>

          <Panel className="p-5">
            <h2 className="text-base font-semibold text-ink">Delete account</h2>
            <p className="mt-2 text-sm text-muted">
              This removes the user and their donor profile.
            </p>
            <div className="mt-4">
              <ConfirmAction
                label="Delete account"
                confirmLabel="Delete this account"
                busyLabel="Deleting…"
                onConfirm={async () => {
                  await api(`/admin/users/${user.id}`, { method: 'DELETE' })
                  navigate('/users')
                }}
              />
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}

export default UserDetail
