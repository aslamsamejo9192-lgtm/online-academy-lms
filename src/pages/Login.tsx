import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { BRAND } from '../config/brand'
import { Button, Card, Input, Spinner } from '../components/ui'
import PublicLayout, { dashboardPathForRole } from '../components/PublicLayout'

function friendlyError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('invalid-credential') || lower.includes('wrong-password') || lower.includes('user-not-found')) {
    return 'Incorrect email or password. Please try again.'
  }
  if (lower.includes('too-many-requests')) {
    return 'Too many attempts. Please wait a few minutes and try again.'
  }
  if (lower.includes('invalid-email')) {
    return 'Please enter a valid email address.'
  }
  if (lower.includes('network')) {
    return 'Network error. Please check your connection and try again.'
  }
  return 'Login failed. Please try again.'
}

export default function Login() {
  const { user, role, loading, signIn, signInWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? null

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)

  useEffect(() => {
    if (!loading && user) {
      navigate(from ?? dashboardPathForRole(role), { replace: true })
    }
  }, [user, role, loading, navigate, from])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
    }
    setSubmitting(true)
    try {
      await signIn(email.trim(), password)
      // Redirect happens in the effect above once auth state updates.
    } catch (err) {
      setError(err instanceof Error ? friendlyError(err.message) : 'Login failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogle() {
    setError('')
    setGoogleBusy(true)
    try {
      await signInWithGoogle()
      // Redirect happens in the effect above once auth state updates.
    } catch (err) {
      setError(err instanceof Error ? friendlyError(err.message) : 'Google sign-in failed. Please try again.')
    } finally {
      setGoogleBusy(false)
    }
  }

  return (
    <PublicLayout>
      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-md">
            <h1 className="text-center text-3xl font-bold text-slate-900">Welcome back</h1>
            <p className="mt-2 text-center text-slate-600">
              Log in to {BRAND.name} to continue learning.
            </p>

            <Card className="mt-8 p-6 sm:p-8">
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <div>
                  <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Email address
                  </label>
                  <Input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Your password"
                      autoComplete="current-password"
                      className="pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                {error && (
                  <p className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    {error}
                  </p>
                )}
                <Button type="submit" disabled={submitting} className="w-full justify-center py-3">
                  {submitting ? (
                    <>
                      <Spinner />
                      Logging in…
                    </>
                  ) : (
                    'Log in'
                  )}
                </Button>
              </form>

              <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                or continue with
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <Button
                type="button"
                onClick={handleGoogle}
                disabled={googleBusy}
                className="w-full justify-center bg-white py-3 text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
              >
                {googleBusy ? (
                  <>
                    <Spinner />
                    Connecting…
                  </>
                ) : (
                  'Continue with Google'
                )}
              </Button>

              <div className="mt-6 space-y-2 text-center text-sm text-slate-600">
                <p>
                  <Link to="/forgot-password" className="font-semibold text-violet-700 hover:underline">
                    Forgot your password?
                  </Link>
                </p>
                <p>
                  Don&apos;t have an account?{' '}
                  <Link to="/register" className="font-semibold text-violet-700 hover:underline">
                    Register
                  </Link>
                </p>
              </div>
            </Card>
          </div>
        </div>
      </section>
    </PublicLayout>
  )
}
