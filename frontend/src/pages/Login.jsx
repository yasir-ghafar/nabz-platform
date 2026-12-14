import { useState } from 'react'
import { useNavigate } from 'react-router'

const ADMIN_EMAIL = 'admin@admin.com'
const ADMIN_PASSWORD = 'admin'

function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()

    const emailMatches = email.trim() === ADMIN_EMAIL
    const passwordMatches = password === ADMIN_PASSWORD

    if (!emailMatches || !passwordMatches) {
      setError('Invalid email or password.')
      return
    }

    setError('')
    navigate('/home')
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-cream px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl border border-line bg-surface px-8 py-10 shadow-[0_24px_60px_-32px_rgba(26,18,20,0.28)]"
      >
        <h1 className="text-center text-3xl font-semibold tracking-tight text-crimson">
          Nabz
        </h1>

        <div className="mt-8 space-y-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">
              Email
            </span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setError('')
              }}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted focus:border-crimson focus:ring-2 focus:ring-crimson/15"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-ink">
              Password
            </span>
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setError('')
              }}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted focus:border-crimson focus:ring-2 focus:ring-crimson/15"
            />
          </label>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(event) => setShowPassword(event.target.checked)}
              className="size-4 accent-crimson"
            />
            {showPassword ? 'Hide password' : 'Show password'}
          </label>
        </div>

        {error ? (
          <p role="alert" className="mt-4 text-sm text-emergency">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          className="mt-8 w-full rounded-lg bg-crimson px-4 py-2.5 text-sm font-medium text-surface transition hover:bg-crimson-dark"
        >
          Sign in
        </button>
      </form>
    </main>
  )
}

export default Login
