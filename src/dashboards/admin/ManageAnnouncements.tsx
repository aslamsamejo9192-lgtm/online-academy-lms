import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { db } from '../../lib/firebase'
import { Badge, Button, Card, EmptyState, Input, Modal, Select, Skeleton, Textarea } from '../../components/ui'

type Audience = 'all' | 'students' | 'instructors'

interface Announcement {
  id: string
  title: string
  body: string
  audience: Audience
  createdBy?: string
  createdAt?: unknown
}

function fmtDate(v: unknown): string {
  if (!v) return ''
  const d =
    typeof v === 'object' && v !== null && 'toDate' in v && typeof (v as { toDate: () => Date }).toDate === 'function'
      ? (v as { toDate: () => Date }).toDate()
      : new Date(v as string | number)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString()
}

const AUDIENCE_LABELS: Record<Audience, string> = {
  all: 'Everyone',
  students: 'Students',
  instructors: 'Instructors',
}

export default function ManageAnnouncements() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Announcement | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [audience, setAudience] = useState<Audience>('all')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null)

  const load = async () => {
    const snap = await getDocs(collection(db, 'announcements'))
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }))
    rows.sort((a, b) => {
      const ta = a.createdAt as { toMillis?: () => number } | undefined
      const tb = b.createdAt as { toMillis?: () => number } | undefined
      return (tb?.toMillis?.() ?? 0) - (ta?.toMillis?.() ?? 0)
    })
    setAnnouncements(rows)
  }

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      try {
        await load()
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [])

  const notifyAudience = async (audienceValue: Audience, announcementTitle: string, announcementBody: string) => {
    const usersSnap = await getDocs(collection(db, 'users'))
    const targets = usersSnap.docs.filter((d) => {
      const role = (d.data() as { role?: string }).role
      if (audienceValue === 'all') return true
      if (audienceValue === 'students') return role === 'student'
      return role === 'instructor'
    })
    await Promise.all(
      targets.map((d) =>
        addDoc(collection(db, 'notifications'), {
          userId: d.id,
          title: announcementTitle,
          body: announcementBody,
          type: 'announcement',
          isRead: false,
          createdAt: serverTimestamp(),
        }),
      ),
    )
  }

  const openNew = () => {
    setEditing(null)
    setTitle('')
    setBody('')
    setAudience('all')
    setError('')
    setFormOpen(true)
  }

  const openEdit = (a: Announcement) => {
    setEditing(a)
    setTitle(a.title)
    setBody(a.body)
    setAudience(a.audience)
    setError('')
    setFormOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!title.trim() || !body.trim()) {
      setError('A title and a message are required.')
      return
    }
    setSaving(true)
    setError('')
    try {
      if (editing) {
        await updateDoc(doc(db, 'announcements', editing.id), {
          title: title.trim(),
          body: body.trim(),
          audience,
        })
      } else {
        await addDoc(collection(db, 'announcements'), {
          title: title.trim(),
          body: body.trim(),
          audience,
          isPublished: true,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
        })
        await notifyAudience(audience, title.trim(), body.trim())
      }
      setFormOpen(false)
      await load()
    } catch {
      setError('Could not save the announcement. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    await deleteDoc(doc(db, 'announcements', deleteTarget.id))
    setAnnouncements((prev) => prev.filter((a) => a.id !== deleteTarget.id))
    setDeleteTarget(null)
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Announcements</h1>
          <p className="text-sm text-gray-500">New announcements notify the chosen audience.</p>
        </div>
        <Button onClick={openNew}>
          <Plus className="mr-2 h-4 w-4" /> New Announcement
        </Button>
      </div>

      {announcements.length === 0 ? (
        <EmptyState title="No announcements yet" description="Create an announcement to notify students or instructors." />
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => (
            <Card key={a.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-gray-900">{a.title}</h2>
                    <Badge>{AUDIENCE_LABELS[a.audience]}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">{a.body}</p>
                  <p className="mt-1 text-xs text-gray-500">{fmtDate(a.createdAt) || ''}</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => openEdit(a)}>
                    <Pencil className="mr-1 h-4 w-4" /> Edit
                  </Button>
                  <Button variant="outline" onClick={() => setDeleteTarget(a)}>
                    <Trash2 className="mr-1 h-4 w-4" /> Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Announcement' : 'New Announcement'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="ann-title">Title</label>
            <Input id="ann-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Announcement title" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="ann-body">Message</label>
            <Textarea id="ann-body" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write the announcement…" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="ann-audience">Audience</label>
            <Select id="ann-audience" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
              <option value="all">Everyone</option>
              <option value="students">Students only</option>
              <option value="instructors">Instructors only</option>
            </Select>
          </div>
          {editing && (
            <p className="text-xs text-gray-500">Editing does not resend notifications.</p>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save announcement'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Delete announcement?">
        <p className="text-sm text-gray-600">
          This will permanently delete “{deleteTarget?.title}”. Notifications already sent will remain.
          This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={() => void confirmDelete()}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
