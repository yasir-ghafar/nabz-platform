import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, errorMessage } from '../api.js'
import { BLOOD_TYPES, VERIFICATION_OPTIONS } from '../domain.js'
import {
  Alert,
  PageHeading,
  Panel,
  SelectInput,
  TextInput,
  secondaryButtonClass,
} from '../components/Form.jsx'
import Pager from '../components/Pager.jsx'
import { AvailabilityPill, BloodType, VerificationPill } from '../components/StatusPill.jsx'

function Donors() {
  const [searchParams, setSearchParams] = useSearchParams()
  const queryString = searchParams.toString()
  const q = searchParams.get('q') ?? ''
  const [query, setQuery] = useState(q)
  const [querySource, setQuerySource] = useState(q)
  if (q !== querySource) {
    setQuerySource(q)
    setQuery(q)
  }

  const [result, setResult] = useState({
    key: null,
    donors: [],
    total: 0,
    page: 1,
    limit: 20,
    error: '',
  })
  const loading = result.key !== queryString
  const donors = result.donors
  const error = loading ? '' : result.error

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams(queryString)
    const pageParam = Number(params.get('page') || '1')
    const nextPage = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1
    const request = new URLSearchParams()
    const search = params.get('q')
    const bloodType = params.get('bloodType')
    const verification = params.get('verification')
    const availability = params.get('availability')
    if (search) request.set('q', search)
    if (bloodType) request.set('bloodType', bloodType)
    if (verification) request.set('verificationStatus', verification)
    if (availability) request.set('availability', availability)
    request.set('page', String(nextPage))

    api(`/admin/donors?${request.toString()}`)
      .then((payload) => {
        if (ignore) return
        setResult({
          key: queryString,
          donors: payload.data.donors,
          total: payload.data.total,
          page: payload.data.page,
          limit: payload.data.limit,
          error: '',
        })
      })
      .catch((err) => {
        if (ignore) return
        setResult({
          key: queryString,
          donors: [],
          total: 0,
          page: 1,
          limit: 20,
          error: errorMessage(err),
        })
      })

    return () => {
      ignore = true
    }
  }, [queryString])

  function updateFilter(key, value) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    setSearchParams(next)
  }

  function search(event) {
    event.preventDefault()
    updateFilter('q', query.trim())
  }

  function goToPage(nextPage) {
    const next = new URLSearchParams(searchParams)
    if (nextPage <= 1) next.delete('page')
    else next.set('page', String(nextPage))
    setSearchParams(next)
  }

  const filtered = Boolean(q || searchParams.get('bloodType') || searchParams.get('verification') || searchParams.get('availability'))

  return (
    <div>
      <PageHeading
        title="Donor profiles"
        description="Search donors, check identity, and update availability."
      />

      <Panel className="mt-6">
        <form onSubmit={search} className="grid gap-3 border-b border-line p-4 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,0.8fr))_auto]">
          <label>
            <span className="sr-only">Search donor profiles</span>
            <TextInput
              value={query}
              placeholder="Search name, city, area, or phone"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">Blood type</span>
            <SelectInput
              value={searchParams.get('bloodType') ?? ''}
              onChange={(event) => updateFilter('bloodType', event.target.value)}
            >
              <option value="">All blood types</option>
              {BLOOD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </SelectInput>
          </label>
          <label>
            <span className="sr-only">Verification</span>
            <SelectInput
              value={searchParams.get('verification') ?? ''}
              onChange={(event) => updateFilter('verification', event.target.value)}
            >
              <option value="">All checks</option>
              {VERIFICATION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </SelectInput>
          </label>
          <label>
            <span className="sr-only">Availability</span>
            <SelectInput
              value={searchParams.get('availability') ?? ''}
              onChange={(event) => updateFilter('availability', event.target.value)}
            >
              <option value="">Ready and resting</option>
              <option value="ready">Ready</option>
              <option value="resting">Resting</option>
            </SelectInput>
          </label>
          <div className="flex gap-2">
            <button type="submit" className={secondaryButtonClass}>
              Search
            </button>
            {filtered ? (
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={() => setSearchParams(new URLSearchParams())}
              >
                Clear
              </button>
            ) : null}
          </div>
        </form>

        {error ? (
          <div className="p-4">
            <Alert>{error}</Alert>
          </div>
        ) : null}

        {loading ? <p className="px-5 py-6 text-sm text-muted">Loading donor profiles…</p> : null}

        {!loading && !error && donors.length === 0 ? (
          <p className="px-5 py-8 text-sm text-muted">
            {filtered ? 'No donor profiles match those filters.' : 'No donor profiles yet. Create one from a user account.'}
          </p>
        ) : null}

        {!loading && donors.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <caption className="sr-only">Donor profiles</caption>
              <thead className="border-b border-line text-xs font-medium uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Donor</th>
                  <th className="px-4 py-3 font-medium">Blood</th>
                  <th className="px-4 py-3 font-medium">Place</th>
                  <th className="px-4 py-3 font-medium">Public phone</th>
                  <th className="px-4 py-3 font-medium">Verification</th>
                  <th className="px-4 py-3 font-medium">Availability</th>
                  <th className="px-4 py-3 font-medium">Donations</th>
                </tr>
              </thead>
              <tbody>
                {donors.map((donor) => (
                  <tr key={donor.userId} className="border-b border-line last:border-b-0">
                    <td className="px-4 py-3">
                      <Link
                        to={`/donors/${donor.userId}`}
                        className="font-medium text-ink hover:text-crimson"
                      >
                        {donor.name || 'Unnamed'}
                      </Link>
                      <Link
                        to={`/users/${donor.userId}`}
                        className="mt-0.5 block text-xs text-muted hover:text-crimson"
                      >
                        {donor.email}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <BloodType type={donor.bloodType} />
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {donor.city}, {donor.area}
                    </td>
                    <td className="px-4 py-3 text-muted">{donor.phonePublic}</td>
                    <td className="px-4 py-3">
                      <VerificationPill status={donor.verificationStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <AvailabilityPill available={donor.isAvailable} />
                    </td>
                    <td className="px-4 py-3 text-muted">{donor.donationCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <Pager page={result.page} limit={result.limit} total={loading ? 0 : result.total} onPage={goToPage} />
      </Panel>
    </div>
  )
}

export default Donors
