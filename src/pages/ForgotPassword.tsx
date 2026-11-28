import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { Button, Card, Input, Spinner } from '../components/ui'
import PublicLayout from '../components/PublicLayout'

export default function ForgotPassword() {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!email.trim()) {
      setError('Please enter your email address.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    setSending(true)
    try {
      await resetPassword(email.trim())
      setSent(true)
    } catch (err) {
      const message = err instanceof Error ? err.message.toLowerCase() : ''
      if (message.includes('user-not-found')) {
        setError('No account was found with this email address.')
      } else if (message.includes('invalid-email')) {
        setError('Please enter a valid email address.')
      } else {
        setError('The reset email could not be sent. Please try again.')
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <PublicLayout>
      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-md">
            <h1 className="text-center text-3xl font-bold text-slate-900">Forgot your password?</h1>
            <p className="mt-2 text-center text-slate-600">
              Enter the email you registered with and we will send you a link to
              reset your password.
            </p>

            <Card className="mt-8 p-6 sm:p-8">
              {sent ? (
                <div className="py-4 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
                  <h2 className="mt-4 text-xl font-bold text-slate-900">Check your inbox</h2>
                  <p className="mt-2 text-slate-600">
                    If an account exists for{' '}
                    <span className="break-all font-semibold text-slate-900">{email}</span>, a
                    password reset link has been sent to it. Follow the link in the
                    email to choose a new password. If you do not see it, check your
                    spam folder.
                  </p>
                  <Link
                    to="/login"
                    className="mt-6 inline-block rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-700"
                  >
                    Back to login
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div>
                    <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        id="forgot-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="pl-9"
                      />
                    </div>
                  </div>
                  {error && (
                    <p className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      {error}
                    </p>
                  )}
                  <Button type="submit" disabled={sending} className="w-full justify-center py-3">
                    {sending ? (
                      <>
                        <Spinner />
                        Sending…
                      </>
                    ) : (
                      'Send reset link'
                    )}
                  </Button>
                  <p className="text-center text-sm text-slate-600">
                    Remembered your password?{' '}
                    <Link to="/login" className="font-semibold text-violet-700 hover:underline">
                      Back to login
                    </Link>
                  </p>
                </form>
              )}
            </Card>
          </div>
        </div>
      </section>
    </PublicLayout>
  )
}
