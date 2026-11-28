import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { GraduationCap, LogOut, Mail, Menu, X } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { BRAND } from '../config/brand'
import { Button, Spinner } from '../components/ui'

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/courses', label: 'Courses' },
  { to: '/teachers', label: 'Teachers' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/contact', label: 'Contact' },
]

export function dashboardPathForRole(role: string | null | undefined): string {
  if (role === 'admin') return '/admin'
  if (role === 'instructor') return '/teacher'
  return '/dashboard'
}

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive
    ? 'text-violet-700 font-semibold'
    : 'text-slate-600 hover:text-violet-700'
}

export default function PublicLayout({ children }: { children: ReactNode }) {
  const { user, profile, role, loading, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()

  const profileRecord = profile as { displayName?: string; name?: string } | null | undefined
  const displayName =
    profileRecord?.displayName ?? profileRecord?.name ?? user?.displayName ?? user?.email ?? ''
  const initial = displayName.trim().charAt(0).toUpperCase() || 'U'

  async function handleSignOut() {
    await signOut()
    setMenuOpen(false)
    navigate('/')
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-500 text-white">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="truncate text-lg font-bold text-slate-900">{BRAND.name}</span>
          </Link>

          <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.to === '/'} className={navLinkClass}>
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            {loading ? (
              <Spinner />
            ) : user ? (
              <>
                <Link
                  to={dashboardPathForRole(role)}
                  className="flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-violet-700"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-700">
                    {initial}
                  </span>
                  <span className="max-w-32 truncate">{displayName}</span>
                </Link>
                <Button onClick={handleSignOut} className="inline-flex items-center gap-1.5">
                  <LogOut className="h-4 w-4" />
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-4 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-50"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {menuOpen && (
          <nav className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 lg:hidden" aria-label="Mobile navigation">
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-violet-50 font-semibold text-violet-700' : 'text-slate-700 hover:bg-slate-100'}`
                  }
                  onClick={() => setMenuOpen(false)}
                >
                  {link.label}
                </NavLink>
              ))}
            </div>
            <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
              {loading ? (
                <Spinner />
              ) : user ? (
                <>
                  <Link
                    to={dashboardPathForRole(role)}
                    className="rounded-lg bg-violet-600 px-4 py-2 text-center text-sm font-semibold text-white"
                    onClick={() => setMenuOpen(false)}
                  >
                    Go to dashboard
                  </Link>
                  <Button onClick={handleSignOut} className="w-full justify-center">
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="rounded-lg border border-violet-600 px-4 py-2 text-center text-sm font-semibold text-violet-700"
                    onClick={() => setMenuOpen(false)}
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-lg bg-violet-600 px-4 py-2 text-center text-sm font-semibold text-white"
                    onClick={() => setMenuOpen(false)}
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-slate-900 text-slate-300">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-500 text-white">
                <GraduationCap className="h-5 w-5" />
              </span>
              <span className="text-lg font-bold text-white">{BRAND.name}</span>
            </div>
            <p className="mt-4 text-sm leading-relaxed">
              {BRAND.name} is an online learning academy offering practical, affordable
              courses taught by real instructors. Learn at your own pace, track your
              progress, and earn certificates for the skills you build.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-white">Quick links</h3>
            <ul className="mt-4 space-y-2 text-sm">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/privacy" className="hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-white">Contact</h3>
            <p className="mt-4 text-sm leading-relaxed">
              Questions about a course or enrollment? Send us a message through the
              contact page or email us directly.
            </p>
            <a
              href={`mailto:${BRAND.email}`}
              className="mt-3 inline-flex items-center gap-2 break-all text-sm font-medium text-white hover:underline"
            >
              <Mail className="h-4 w-4 shrink-0" />
              {BRAND.email}
            </a>
          </div>
        </div>
        <div className="border-t border-slate-800">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs sm:flex-row sm:px-6 lg:px-8">
            <p>&copy; {new Date().getFullYear()} {BRAND.name}. All rights reserved.</p>
            <p className="flex gap-4">
              <Link to="/privacy" className="hover:text-white">Privacy</Link>
              <Link to="/terms" className="hover:text-white">Terms</Link>
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
