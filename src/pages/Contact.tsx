import { useState } from 'react'
import type { FormEvent } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { AlertCircle, CheckCircle2, Mail, Send } from 'lucide-react'
import { db, isFirebaseConfigured } from '../lib/firebase'
import { BRAND } from '../config/brand'
import { Button, Card, Input, Spinner, Textarea } from '../components/ui'
import PublicLayout from '../components/PublicLayout'

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export default function Contact() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('Please fill in your name, email and message.')
      return
    }
    if (!isValidEmail(email.trim())) {
      setError('Please enter a valid email address.')
      return
    }
    if (message.trim().length < 10) {
      setError('Please write a message of at least 10 characters.')
      return
    }
    if (!isFirebaseConfigured) {
      setError('The contact form is not available right now. Please email us directly.')
      return
    }
    setSending(true)
    try {
      await addDoc(collection(db, 'contactMessages'), {
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
        createdAt: serverTimestamp(),
        status: 'new',
      })
      setSent(true)
      setName('')
      setEmail('')
      setMessage('')
    } catch {
      setError('Your message could not be sent. Please try again or email us directly.')
    } finally {
      setSending(false)
    }
  }

  return (
    <PublicLayout>
      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl">
            <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Contact us</h1>
            <p className="mt-3 text-slate-600">
              Questions about a course, an enrollment, or payment? Send us a message
              and we will get back to you.
            </p>

            <Card className="mt-8 p-6 sm:p-8">
              {sent ? (
                <div className="py-6 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-green-600" />
                  <h2 className="mt-4 text-xl font-bold text-slate-900">Message sent</h2>
                  <p className="mt-2 text-slate-600">
                    Thank you for reaching out. We have received your message and will
                    reply to your email as soon as we can.
                  </p>
                  <Button onClick={() => setSent(false)} className="mt-6">
                    Send another message
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div>
                    <label htmlFor="contact-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Your name
                    </label>
                    <Input
                      id="contact-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      autoComplete="name"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Email address
                    </label>
                    <Input
                      id="contact-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-message" className="mb-1.5 block text-sm font-medium text-slate-700">
                      Message
                    </label>
                    <Textarea
                      id="contact-message"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="How can we help?"
                      rows={5}
                    />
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
                      <>
                        <Send className="h-4 w-4" />
                        Send message
                      </>
                    )}
                  </Button>
                </form>
              )}
            </Card>

            <p className="mt-6 flex items-center justify-center gap-2 text-center text-sm text-slate-600">
              <Mail className="h-4 w-4 shrink-0" />
              Prefer email? Write to us at{' '}
              <a href={`mailto:${BRAND.email}`} className="break-all font-semibold text-violet-700 hover:underline">
                {BRAND.email}
              </a>
            </p>
          </div>
        </div>
      </section>
    </PublicLayout>
  )
}
