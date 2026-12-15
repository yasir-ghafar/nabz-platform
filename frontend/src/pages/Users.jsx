import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api, errorMessage } from '../api.js'
import {
  Alert,
  Field,
  PageHeading,
  Panel,
  TextInput,
  primaryButtonClass,
  secondaryButtonClass,
} from '../components/Form.jsx'
import Pager from '../components/Pager.jsx'
import { BloodType, VerificationPill } from '../components/StatusPill.jsx'
import { formatDate } from '../format.js'

const emptyUser = { name: '', email: '', phone: '', password: '' }

function Users() {
  const navigate = useNavigate()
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
    users: [],
    total: 0,
    page: 1,
    limit: 20,
    error: '',
  })
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState(emptyUser)
  const [createError, setCreateError] = useState('')
  const [saving, setSaving] = useState(false)
  const loading = result.key !== queryString
  const users = result.users
  const error = loading ? '' : result.error

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams(queryString)
    const pageParam = Number(params.get('page') || '1')
    const nextPage = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1
    const request = new URLSearchParams()
    const search = params.get('q')
    if (search) request.set('q', search)
    request.set('page', String(nextPage))

    api(`/admin/users?${request.toString()}`)
      .then((payload) => {
        if (ignore) return
        setResult({
          key: queryString,
          users: payload.data.users,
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
          users: [],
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

  function search(event) {
    event.preventDefault()
    const next = new URLSearchParams(searchParams)
    const value = query.trim()
    if (value) next.set('q', value)
    else next.delete('q')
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

  async function createUser(event) {
    event.preventDefault()
    setSaving(true)
    setCreateError('')
    try {
      const result = await api('/admin/users', {
        method: 'POST',
        body: {
          name: draft.name,
          email: draft.email,
          phone: draft.phone,
          password: draft.password,
        },
      })
      navigate(`/users/${result.data.id}`)
    } catch (err) {
      setCreateError(errorMessage(err))
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeading
        title="Users"
        description="Create accounts and open a donor profile from any user."
        action={
          <button
            type="button"
            className={creating ? secondaryButtonClass : primaryButtonClass}
            onClick={() => setCreating((open) => !open)}
          >
            {creating ? 'Close' : 'Add user'}
          </button>
        }
      />

      {creating ? (
        <Panel className="mt-6 p-5">
          <form onSubmit={createUser} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <TextInput
                  required
                  value={draft.name}
                  autoComplete="off"
                  onChange={(event) => updateDraft('name', event.target.value)}
                />
              </Field>
              <Field label="Email">
                <TextInput
                  type="email"
                  required
                  value={draft.email}
                  autoComplete="off"
                  onChange={(event) => updateDraft('email', event.target.value)}
                />
              </Field>
              <Field label="Phone">
                <TextInput
                  type="tel"
                  required
                  value={draft.phone}
                  autoComplete="off"
                  onChange={(event) => updateDraft('phone', event.target.value)}
                />
              </Field>
              <Field label="Password">
                <TextInput
                  type="password"
                  required
                  minLength={6}
                  value={draft.password}
                  autoComplete="new-password"
                  onChange={(event) => updateDraft('password', event.target.value)}
                />
              </Field>
            </div>
            <Alert>{createError}</Alert>
            <button type="submit" className={primaryButtonClass} disabled={saving}>
              {saving ? 'Creating…' : 'Create user'}
            </button>
          </form>
        </Panel>
      ) : null}

      <Panel className="mt-6">
        <form onSubmit={search} className="flex flex-wrap gap-2 border-b border-line p-4">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Search users</span>
            <TextInput
              value={query}
              placeholder="Search name, email, or phone"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <button type="submit" className={secondaryButtonClass}>
            Search
          </button>
        </form>

        {error ? (
          <div className="p-4">
            <Alert>{error}</Alert>
          </div>
        ) : null}

        {loading ? <p className="px-5 py-6 text-sm text-muted">Loading users…</p> : null}

        {!loading && !error && users.length === 0 ? (
          <div className="px-5 py-8">
            <p className="text-sm text-muted">
              {q ? 'No users match that search.' : 'No accounts yet.'}
            </p>
            {!q ? (
              <button
                type="button"
                className={`${primaryButtonClass} mt-4`}
                onClick={() => setCreating(true)}
              >
                Add user
              </button>
            ) : null}
          </div>
        ) : null}

        {!loading && users.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <caption className="sr-only">Users</caption>
              <thead className="border-b border-line text-xs font-medium uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Donor</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b border-line last:border-b-0">
                    <td className="px-4 py-3">
                      <Link to={`/users/${user.id}`} className="font-medium text-ink hover:text-crimson">
                        {user.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted">{user.email}</td>
                    <td className="px-4 py-3 text-muted">{user.phone}</td>
                    <td className="px-4 py-3">
                      {user.donor ? (
                        <Link to={`/donors/${user.id}`} className="inline-flex items-center gap-2">
                          <BloodType type={user.donor.bloodType} />
                          <VerificationPill status={user.donor.verificationStatus} />
                        </Link>
                      ) : (
                        <span className="text-muted">No profile</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">{formatDate(user.createdAt)}</td>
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

export default Users
