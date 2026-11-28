import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { useAuth } from '../../lib/auth'
import { BRAND } from '../../config/brand'
import { db } from '../../lib/firebase'
import { Button, Card, Input, Skeleton } from '../../components/ui'

export default function AdminSettings() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [contactEmail, setContactEmail] = useState('')
  const [supportPhone, setSupportPhone] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'site'))
        if (snap.exists() && !cancelled) {
          const data = snap.data() as { contactEmail?: string; supportPhone?: string }
          setContactEmail(data.contactEmail ?? '')
          setSupportPhone(data.supportPhone ?? '')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    setSaving(true)
    setSaved(false)
    setError('')
    try {
      await setDoc(
        doc(db, 'settings', 'site'),
        {
          contactEmail: contactEmail.trim(),
          supportPhone: supportPhone.trim(),
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      )
      setSaved(true)
    } catch {
      setError('Could not save settings. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Settings</h1>

      <Card>
        <h2 className="mb-1 text-base font-semibold text-gray-900">Academy brand</h2>
        <p className="text-sm text-gray-600">
          Academy name: <span className="font-medium text-gray-900">{BRAND.name}</span>
        </p>
        <p className="mt-2 text-xs text-gray-500">
          The brand name and logo are set in the app configuration (<code>src/config/brand.ts</code>) and are not
          edited from this page.
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 text-base font-semibold text-gray-900">Contact details</h2>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="settings-email">
              Contact email
            </label>
            <Input
              id="settings-email"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="support@example.com"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="settings-phone">
              Support phone (optional)
            </label>
            <Input
              id="settings-phone"
              type="tel"
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
              placeholder="+92 300 0000000"
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          {saved && <p className="text-sm font-medium text-green-700">Settings saved.</p>}
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save settings'}
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="mb-3 text-base font-semibold text-gray-900">First admin setup</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-gray-700">
          <li>
            The first admin account is created by registering a normal account, then setting its{' '}
            <code>users/{'{uid}'}.role</code> field to <code>admin</code> in the Firestore console.
          </li>
          <li>Only that admin can open this dashboard and manage instructors, courses and payments.</li>
          <li>Promote trusted users to instructor from the Instructors page — never share the admin account.</li>
          <li>
            Payments are verified manually from the Payments page. A payment is only marked verified when an admin
            confirms it there.
          </li>
          <li>Keep the Firebase console and any API keys private — they never belong in the app code.</li>
        </ol>
      </Card>
    </div>
  )
}
