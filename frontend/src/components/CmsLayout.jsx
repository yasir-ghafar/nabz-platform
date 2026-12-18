import { Link, NavLink, useNavigate } from 'react-router'
import { clearSession, getUser } from '../session.js'

const itemClass = ({ isActive }) =>
  [
    'block whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium',
    isActive ? 'bg-rose text-crimson' : 'text-ink hover:bg-rose/60',
  ].join(' ')

export default function CmsLayout({ children }) {
  const navigate = useNavigate()
  const user = getUser()

  function signOut() {
    clearSession()
    navigate('/')
  }

  return (
    <div className="min-h-svh bg-cream text-ink md:grid md:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="flex flex-col border-b border-line bg-surface md:sticky md:top-0 md:h-svh md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <Link to="/home" className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight text-crimson">Nabz</span>
            <span className="text-xs font-medium uppercase tracking-[0.14em] text-muted">CMS</span>
          </Link>
          <button type="button" className="text-sm font-medium text-crimson md:hidden" onClick={signOut}>
            Sign out
          </button>
        </div>

        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:block md:px-3 md:pb-0">
          <NavLink to="/home" end className={itemClass}>
            Home
          </NavLink>
          <NavLink to="/users" className={itemClass}>
            Users
          </NavLink>
          <NavLink to="/donors" className={itemClass}>
            Donor profiles
          </NavLink>
          <NavLink to="/blood-banks" className={itemClass}>
            Blood banks
          </NavLink>
        </nav>

        <div className="mt-auto hidden border-t border-line px-5 py-5 md:block">
          <p className="truncate text-sm font-medium text-ink">{user?.name || 'Nabz Admin'}</p>
          <p className="truncate text-xs text-muted">{user?.email}</p>
          <button type="button" className="mt-3 text-sm font-medium text-crimson" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </div>
    </div>
  )
}
