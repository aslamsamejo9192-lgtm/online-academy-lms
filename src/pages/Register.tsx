import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff, Info } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { BRAND } from '../config/brand'
import { Button, Card, Input, Spinner } from '../components/ui'
import PublicLayout, { dashboardPathForRole } from '../components/PublicLayout'

function friendlyError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('email-already-in-use')) {
    return 'An account with this email already exists. Try logging in instead.'
  }
  if (lower.includes('invalid-email')) {
    return 'Please enter a valid email address.'
  }
  if (lower.includes('weak-password')) {
    return 'Your password is too weak. Use at least 6 characters.'
  }
  if (lower.includes('network')) {
    return 'Network error. Please check your connection and try again.'
  }
  return 'Registration failed. Please try again.'
}

export default function Register() {
  const { user, role, loading, signUp } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!loading && user) {
      navigate(dashboardPathForRole(role), { replace: true })
    }
  }, [user, role, loading, navigate])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Please enter your full name.')
      return
    }
    if (!email.trim()) {
      setError('Please enter your email address.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Your password must be at least 6 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      await signUp(name.trim(), email.trim(), password)
      // Redirect happens in the effect above once auth state updates.
    } catch (err) {
      setError(err instanceof Error ? friendlyError(err.message) : 'Registration failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PublicLayout>
      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-md">
            <h1 className="text-center text-3xl font-bold text-slate-900">Create your account</h1>
            <p className="mt-2 text-center text-slate-600">
              Join {BRAND.name} as a student — free, and ready in under a minute.
            </p>

            <Card className="mt-8 p-6 sm:p-8">
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <div>
                  <label htmlFor="register-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Full name
                  </label>
                  <Input
                    id="register-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    autoComplete="name"
                  />
                </div>
                <div>
                  <label htmlFor="register-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Email address
                  </label>
                  <Input
                    id="register-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </div>
                <div>
                  <label htmlFor="register-password" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <Input
                      id="register-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      autoComplete="new-password"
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
                <div>
                  <label htmlFor="register-confirm" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Confirm password
                  </label>
                  <Input
                    id="register-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat your password"
                    autoComplete="new-password"
                  />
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
                      Creating account…
                    </>
                  ) : (
                    'Create account'
                  )}
                </Button>
              </form>

              <p className="mt-6 flex items-start gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                Registration creates a student account. Teacher accounts are created
                by an admin only — if you teach and want to join, please contact us.
              </p>

              <p className="mt-6 text-center text-sm text-slate-600">
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-violet-700 hover:underline">
                  Log in
                </Link>
              </p>
            </Card>
          </div>
        </div>
      </section>
    </PublicLayout>
  )
}
