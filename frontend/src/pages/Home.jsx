import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, errorMessage } from '../api.js'
import { Alert, PageHeading, Panel } from '../components/Form.jsx'
import { AvailabilityPill, BloodType, VerificationPill } from '../components/StatusPill.jsx'
import { formatDate } from '../format.js'

function Stat({ label, value, hint, to }) {
  return (
    <Link
      to={to}
      className="rounded-2xl border border-line bg-surface p-5 shadow-[0_16px_40px_-28px_rgba(26,18,20,0.35)] transition hover:border-rose-muted"
    >
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-ink">{value}</p>
      <p className="mt-2 text-sm font-medium text-crimson">{hint}</p>
    </Link>
  )
}

function Home() {
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let ignore = false

    api('/admin/summary')
      .then((result) => {
        if (!ignore) setSummary(result.data)
      })
      .catch((err) => {
        if (!ignore) setError(errorMessage(err))
      })
      .finally(() => {
        if (!ignore) setLoading(false)
      })

    return () => {
      ignore = true
    }
  }, [])

  const counts = summary?.counts

  return (
    <div>
      <PageHeading
        title="Home"
        description="Review accounts, donor profiles, and identity checks."
      />

      {loading ? <p className="mt-8 text-sm text-muted">Loading the latest counts…</p> : null}
      {error ? (
        <div className="mt-8">
          <Alert>{error}</Alert>
        </div>
      ) : null}

      {counts ? (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Users" value={counts.users} hint="Open accounts" to="/users" />
            <Stat label="Donor profiles" value={counts.donors} hint="Open profiles" to="/donors" />
            <Stat
              label="Ready to donate"
              value={counts.ready}
              hint="Available now"
              to="/donors?availability=ready"
            />
            <Stat
              label="Pending verification"
              value={counts.pending}
              hint="Needs an identity check"
              to="/donors?verification=PENDING"
            />
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <Panel>
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <h2 className="text-base font-semibold text-ink">Recent users</h2>
                <Link to="/users" className="text-sm font-medium text-crimson">
                  View all
                </Link>
              </div>
              {summary.recentUsers.length ? (
                <ul>
                  {summary.recentUsers.map((user) => (
                    <li key={user.id} className="border-b border-line px-5 py-3 last:border-b-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/users/${user.id}`}
                            className="font-medium text-ink hover:text-crimson"
                          >
                            {user.name}
                          </Link>
                          <p className="truncate text-sm text-muted">{user.email}</p>
                        </div>
                        <p className="shrink-0 text-xs text-muted">{formatDate(user.createdAt)}</p>
                      </div>
                      <div className="mt-2">
                        {user.donor ? (
                          <Link to={`/donors/${user.id}`} className="inline-flex items-center gap-2">
                            <BloodType type={user.donor.bloodType} />
                            <VerificationPill status={user.donor.verificationStatus} />
                          </Link>
                        ) : (
                          <span className="text-sm text-muted">No donor profile</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-6 text-sm text-muted">No users yet.</p>
              )}
            </Panel>

            <Panel>
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
                <h2 className="text-base font-semibold text-ink">Needs review</h2>
                <Link to="/donors?verification=PENDING" className="text-sm font-medium text-crimson">
                  View all
                </Link>
              </div>
              {summary.pendingDonors.length ? (
                <ul>
                  {summary.pendingDonors.map((donor) => (
                    <li key={donor.userId} className="border-b border-line px-5 py-3 last:border-b-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            to={`/donors/${donor.userId}`}
                            className="font-medium text-ink hover:text-crimson"
                          >
                            {donor.name || 'Unnamed'}
                          </Link>
                          <p className="text-sm text-muted">
                            {donor.city}, {donor.area}
                          </p>
                        </div>
                        <AvailabilityPill available={donor.isAvailable} />
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <BloodType type={donor.bloodType} />
                        <VerificationPill status={donor.verificationStatus} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-6 text-sm text-muted">
                  Nobody is waiting for an identity check.
                </p>
              )}
            </Panel>
          </div>
        </>
      ) : null}
    </div>
  )
}

export default Home
