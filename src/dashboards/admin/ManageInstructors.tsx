import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { Pencil, Plus } from 'lucide-react'
import { db } from '../../lib/firebase'
import { Button, Card, EmptyState, Input, Modal, Skeleton, Textarea } from '../../components/ui'

interface UserRow {
  uid: string
  name: string
  email: string
  role: string
}

interface Instructor {
  uid: string
  name: string
  email: string
  bio?: string
  expertise?: string
}

export default function ManageInstructors() {
  const [loading, setLoading] = useState(true)
  const [instructors, setInstructors] = useState<Instructor[]>([])
  const [allUsers, setAllUsers] = useState<UserRow[]>([])
  const [search, setSearch] = useState('')
  const [promoteOpen, setPromoteOpen] = useState(false)
  const [promoteUid, setPromoteUid] = useState('')
  const [promoteBio, setPromoteBio] = useState('')
  const [promoteExpertise, setPromoteExpertise] = useState('')
  const [editTarget, setEditTarget] = useState<Instructor | null>(null)
  const [editBio, setEditBio] = useState('')
  const [editExpertise, setEditExpertise] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    const [instructorUsers, allUsersSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), where('role', '==', 'instructor'))),
      getDocs(collection(db, 'users')),
    ])
    const users = allUsersSnap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<UserRow, 'uid'>) }))
    setAllUsers(users)
    const rows: Instructor[] = []
    for (const d of instructorUsers.docs) {
      const data = d.data() as { name?: string; email?: string }
      const instSnap = await getDoc(doc(db, 'instructors', d.id))
      const inst = instSnap.exists() ? (instSnap.data() as { bio?: string; expertise?: string }) : {}
      rows.push({ uid: d.id, name: data.name ?? 'Instructor', email: data.email ?? '', bio: inst.bio ?? '', expertise: inst.expertise ?? '' })
    }
    rows.sort((a, b) => a.name.localeCompare(b.name))
    setInstructors(rows)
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

  const promotable = allUsers.filter((u) => u.role !== 'instructor' && u.role !== 'admin')

  const handlePromote = async (e: FormEvent) => {
    e.preventDefault()
    const target = allUsers.find((u) => u.uid === promoteUid)
    if (!target) {
      setError('Select a user to promote.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updateDoc(doc(db, 'users', target.uid), { role: 'instructor' })
      await setDoc(doc(db, 'instructors', target.uid), {
        uid: target.uid,
        name: target.name,
        email: target.email,
        bio: promoteBio.trim(),
        expertise: promoteExpertise.trim(),
        createdAt: serverTimestamp(),
      })
      setPromoteOpen(false)
      setPromoteUid('')
      setPromoteBio('')
      setPromoteExpertise('')
      await load()
    } catch {
      setError('Could not promote this user. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const openEdit = (inst: Instructor) => {
    setEditTarget(inst)
    setEditBio(inst.bio ?? '')
    setEditExpertise(inst.expertise ?? '')
    setError('')
  }

  const handleEditSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!editTarget) return
    setSaving(true)
    setError('')
    try {
      await setDoc(
        doc(db, 'instructors', editTarget.uid),
        { bio: editBio.trim(), expertise: editExpertise.trim() },
        { merge: true },
      )
      setEditTarget(null)
      await load()
    } catch {
      setError('Could not save the instructor profile. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const filtered = instructors.filter((i) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return i.name.toLowerCase().includes(q) || i.email.toLowerCase().includes(q)
  })

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Instructors</h1>
          <p className="text-sm text-gray-500">{instructors.length} instructor{instructors.length === 1 ? '' : 's'}.</p>
        </div>
        <Button onClick={() => setPromoteOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Promote to Instructor
        </Button>
      </div>

      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search instructors…" />

      {filtered.length === 0 ? (
        <EmptyState title="No instructors yet" description="Promote a registered user to instructor to get started." />
      ) : (
        <div className="space-y-3">
          {filtered.map((i) => (
            <Card key={i.uid}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">{i.name}</h2>
                  <p className="truncate text-sm text-gray-500">{i.email}</p>
                  {i.expertise && <p className="mt-1 text-sm text-gray-700">Expertise: {i.expertise}</p>}
                  {i.bio && <p className="mt-1 line-clamp-2 text-sm text-gray-600">{i.bio}</p>}
                </div>
                <Button variant="outline" onClick={() => openEdit(i)}>
                  <Pencil className="mr-1 h-4 w-4" /> Edit bio / expertise
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={promoteOpen} onClose={() => setPromoteOpen(false)} title="Promote user to instructor">
        <form onSubmit={handlePromote} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="promote-user">User</label>
            <select
              id="promote-user"
              value={promoteUid}
              onChange={(e) => setPromoteUid(e.target.value)}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">Select a user</option>
              {promotable.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="promote-expertise">Expertise</label>
            <Input id="promote-expertise" value={promoteExpertise} onChange={(e) => setPromoteExpertise(e.target.value)} placeholder="e.g. Biology, Chemistry" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="promote-bio">Bio</label>
            <Textarea id="promote-bio" value={promoteBio} onChange={(e) => setPromoteBio(e.target.value)} placeholder="Short instructor bio" />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPromoteOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Promoting…' : 'Promote'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={editTarget !== null} onClose={() => setEditTarget(null)} title={`Edit — ${editTarget?.name ?? ''}`}>
        <form onSubmit={handleEditSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="edit-expertise">Expertise</label>
            <Input id="edit-expertise" value={editExpertise} onChange={(e) => setEditExpertise(e.target.value)} placeholder="e.g. Biology, Chemistry" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="edit-bio">Bio</label>
            <Textarea id="edit-bio" value={editBio} onChange={(e) => setEditBio(e.target.value)} placeholder="Short instructor bio" />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
