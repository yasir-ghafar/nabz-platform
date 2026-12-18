import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api, errorMessage } from '../api.js'
import {
  Alert,
  Field,
  PageHeading,
  Panel,
  SelectInput,
  TextInput,
  primaryButtonClass,
  secondaryButtonClass,
} from '../components/Form.jsx'
import Pager from '../components/Pager.jsx'
import { ActivePill } from '../components/StatusPill.jsx'
import { formatTime } from '../format.js'

const emptyBloodBank = {
  name: '',
  area: '',
  city: '',
  latitude: '',
  longitude: '',
  opensAt: '',
  closesAt: '',
  is24h: false,
  isActive: true,
}

function parseCoordinates(latitude, longitude) {
  const latEmpty = latitude === ''
  const lngEmpty = longitude === ''
  if (latEmpty && lngEmpty) return { latitude: undefined, longitude: undefined }
  if (latEmpty !== lngEmpty) {
    return { error: 'Latitude and longitude must both be set, or both left blank.' }
  }
  const lat = Number(latitude)
  const lng = Number(longitude)
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return { error: 'Latitude must be a number between -90 and 90.' }
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { error: 'Longitude must be a number between -180 and 180.' }
  }
  return { latitude: lat, longitude: lng }
}

function hoursLabel(bank) {
  if (bank.is24h) return 'Open 24 hours'
  if (bank.opensAt && bank.closesAt) {
    return `${formatTime(bank.opensAt)} – ${formatTime(bank.closesAt)}`
  }
  return 'Hours not set'
}

function BloodBanks() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const queryString = searchParams.toString()
  const q = searchParams.get('q') ?? ''
  const cityParam = searchParams.get('city') ?? ''
  const areaParam = searchParams.get('area') ?? ''
  const [query, setQuery] = useState(q)
  const [cityFilter, setCityFilter] = useState(cityParam)
  const [areaFilter, setAreaFilter] = useState(areaParam)
  const [filterSource, setFilterSource] = useState(`${q}\0${cityParam}\0${areaParam}`)
  const filterKey = `${q}\0${cityParam}\0${areaParam}`
  if (filterKey !== filterSource) {
    setFilterSource(filterKey)
    setQuery(q)
    setCityFilter(cityParam)
    setAreaFilter(areaParam)
  }

  const [result, setResult] = useState({
    key: null,
    bloodBanks: [],
    total: 0,
    page: 1,
    limit: 20,
    error: '',
  })
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState(emptyBloodBank)
  const [createError, setCreateError] = useState('')
  const [saving, setSaving] = useState(false)
  const loading = result.key !== queryString
  const bloodBanks = result.bloodBanks
  const error = loading ? '' : result.error

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams(queryString)
    const pageParam = Number(params.get('page') || '1')
    const nextPage = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1
    const request = new URLSearchParams()
    const search = params.get('q')
    const city = params.get('city')
    const area = params.get('area')
    const active = params.get('active') ?? 'all'
    if (search) request.set('q', search)
    if (city) request.set('city', city)
    if (area) request.set('area', area)
    request.set('active', active)
    request.set('page', String(nextPage))

    api(`/blood-banks?${request.toString()}`)
      .then((payload) => {
        if (ignore) return
        setResult({
          key: queryString,
          bloodBanks: payload.data.bloodBanks,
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
          bloodBanks: [],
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
    const next = new URLSearchParams(searchParams)
    const searchValue = query.trim()
    const cityValue = cityFilter.trim()
    const areaValue = areaFilter.trim()
    if (searchValue) next.set('q', searchValue)
    else next.delete('q')
    if (cityValue) next.set('city', cityValue)
    else next.delete('city')
    if (areaValue) next.set('area', areaValue)
    else next.delete('area')
    next.delete('page')
    setSearchParams(next)
  }

  function goToPage(nextPage) {
    const next = new URLSearchParams(searchParams)
    if (nextPage <= 1) next.delete('page')
    else next.set('page', String(nextPage))
    setSearchParams(next)
  }

  function updateDraft(field, value) {
    setDraft((current) => ({ ...current, [field]: value }))
    setCreateError('')
  }

  async function createBloodBank(event) {
    event.preventDefault()
    const coords = parseCoordinates(draft.latitude, draft.longitude)
    if (coords.error) {
      setCreateError(coords.error)
      return
    }

    setSaving(true)
    setCreateError('')
    try {
      const body = {
        name: draft.name,
        area: draft.area,
        city: draft.city,
        is24h: draft.is24h,
        isActive: draft.isActive,
        opensAt: draft.is24h ? null : draft.opensAt || null,
        closesAt: draft.is24h ? null : draft.closesAt || null,
      }
      if (coords.latitude !== undefined) {
        body.latitude = coords.latitude
        body.longitude = coords.longitude
      }

      const result = await api('/blood-banks', { method: 'POST', body })
      navigate(`/blood-banks/${result.data.id}`)
    } catch (err) {
      setCreateError(errorMessage(err))
      setSaving(false)
    }
  }

  const filtered = Boolean(
    q || cityParam || areaParam || (searchParams.get('active') && searchParams.get('active') !== 'all'),
  )

  return (
    <div>
      <PageHeading
        title="Blood banks"
        description="Manage collection centers, locations, and operating hours."
        action={
          <button
            type="button"
            className={creating ? secondaryButtonClass : primaryButtonClass}
            onClick={() => setCreating((open) => !open)}
          >
            {creating ? 'Close' : 'Add blood bank'}
          </button>
        }
      />

      {creating ? (
        <Panel className="mt-6 p-5">
          <form onSubmit={createBloodBank} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <TextInput
                  required
                  value={draft.name}
                  autoComplete="off"
                  onChange={(event) => updateDraft('name', event.target.value)}
                />
              </Field>
              <Field label="City">
                <TextInput
                  required
                  value={draft.city}
                  autoComplete="off"
                  onChange={(event) => updateDraft('city', event.target.value)}
                />
              </Field>
              <Field label="Area">
                <TextInput
                  required
                  value={draft.area}
                  autoComplete="off"
                  onChange={(event) => updateDraft('area', event.target.value)}
                />
              </Field>
              <Field label="Latitude">
                <TextInput
                  inputMode="decimal"
                  value={draft.latitude}
                  onChange={(event) => updateDraft('latitude', event.target.value)}
                />
              </Field>
              <Field label="Longitude">
                <TextInput
                  inputMode="decimal"
                  value={draft.longitude}
                  onChange={(event) => updateDraft('longitude', event.target.value)}
                />
              </Field>
              <div />
              <Field label="Opens at">
                <TextInput
                  type="time"
                  disabled={draft.is24h}
                  value={draft.opensAt}
                  onChange={(event) => updateDraft('opensAt', event.target.value)}
                />
              </Field>
              <Field label="Closes at">
                <TextInput
                  type="time"
                  disabled={draft.is24h}
                  value={draft.closesAt}
                  onChange={(event) => updateDraft('closesAt', event.target.value)}
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={draft.is24h}
                onChange={(event) => updateDraft('is24h', event.target.checked)}
                className="size-4 accent-crimson"
              />
              Open 24 hours
            </label>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={draft.isActive}
                onChange={(event) => updateDraft('isActive', event.target.checked)}
                className="size-4 accent-crimson"
              />
              Listed as active
            </label>
            <Alert>{createError}</Alert>
            <button type="submit" className={primaryButtonClass} disabled={saving}>
              {saving ? 'Creating…' : 'Create blood bank'}
            </button>
          </form>
        </Panel>
      ) : null}

      <Panel className="mt-6">
        <form
          onSubmit={search}
          className="grid gap-3 border-b border-line p-4 md:grid-cols-[minmax(0,1.2fr)_repeat(3,minmax(0,0.7fr))_auto]"
        >
          <label>
            <span className="sr-only">Search blood banks</span>
            <TextInput
              value={query}
              placeholder="Search name, city, or area"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">City</span>
            <TextInput
              value={cityFilter}
              placeholder="City"
              onChange={(event) => setCityFilter(event.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">Area</span>
            <TextInput
              value={areaFilter}
              placeholder="Area"
              onChange={(event) => setAreaFilter(event.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">Status</span>
            <SelectInput
              value={searchParams.get('active') ?? 'all'}
              onChange={(event) => {
                const value = event.target.value
                if (value === 'all') updateFilter('active', '')
                else updateFilter('active', value)
              }}
            >
              <option value="all">Active and inactive</option>
              <option value="true">Active only</option>
              <option value="false">Inactive only</option>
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

        {loading ? <p className="px-5 py-6 text-sm text-muted">Loading blood banks…</p> : null}

        {!loading && !error && bloodBanks.length === 0 ? (
          <div className="px-5 py-8">
            <p className="text-sm text-muted">
              {filtered ? 'No blood banks match those filters.' : 'No blood banks yet.'}
            </p>
            {!filtered ? (
              <button
                type="button"
                className={`${primaryButtonClass} mt-4`}
                onClick={() => setCreating(true)}
              >
                Add blood bank
              </button>
            ) : null}
          </div>
        ) : null}

        {!loading && bloodBanks.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <caption className="sr-only">Blood banks</caption>
              <thead className="border-b border-line text-xs font-medium uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Hours</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {bloodBanks.map((bank) => (
                  <tr key={bank.id} className="border-b border-line last:border-b-0">
                    <td className="px-4 py-3">
                      <Link
                        to={`/blood-banks/${bank.id}`}
                        className="font-medium text-ink hover:text-crimson"
                      >
                        {bank.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {bank.city}, {bank.area}
                    </td>
                    <td className="px-4 py-3 text-muted">{hoursLabel(bank)}</td>
                    <td className="px-4 py-3">
                      <ActivePill active={bank.isActive} />
                    </td>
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

export default BloodBanks