import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { db, storage } from '../../lib/firebase'
import { Button, Card, EmptyState, Input, Modal, Select, Skeleton, Textarea } from '../../components/ui'

interface Course {
  id: string
  title: string
}

interface Assignment {
  id: string
  courseId: string
  title: string
  description: string
  instructions?: string
  fileUrl?: string
  dueDate?: unknown
  totalMarks?: number
}

function fmtDate(v: unknown): string {
  if (!v) return ''
  const d =
    typeof v === 'object' && v !== null && 'toDate' in v && typeof (v as { toDate: () => Date }).toDate === 'function'
      ? (v as { toDate: () => Date }).toDate()
      : new Date(v as string | number)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString()
}

function toDateInputValue(v: unknown): string {
  if (!v) return ''
  const d =
    typeof v === 'object' && v !== null && 'toDate' in v && typeof (v as { toDate: () => Date }).toDate === 'function'
      ? (v as { toDate: () => Date }).toDate()
      : new Date(v as string | number)
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

const EMPTY_FORM = {
  courseId: '',
  title: '',
  description: '',
  instructions: '',
  dueDate: '',
  totalMarks: '100',
}

export default function AssignmentManager() {
  const { user } = useAuth()
  const [courses, setCourses] = useState<Course[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Assignment | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Assignment | null>(null)

  const loadAssignments = async (uid: string) => {
    const snap = await getDocs(query(collection(db, 'assignments'), where('createdBy', '==', uid)))
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Assignment, 'id'>) }))
    rows.sort((a, b) => {
      const ta = a.dueDate as { toMillis?: () => number } | undefined
      const tb = b.dueDate as { toMillis?: () => number } | undefined
      return (ta?.toMillis?.() ?? 0) - (tb?.toMillis?.() ?? 0)
    })
    setAssignments(rows)
  }

  useEffect(() => {
    if (!user) return
    let cancelled = false
    const load = async () => {
      try {
        const courseSnap = await getDocs(query(collection(db, 'courses'), where('instructorId', '==', user.uid)))
        if (!cancelled) setCourses(courseSnap.docs.map((d) => ({ id: d.id, ...(d.data() as { title: string }) })))
        await loadAssignments(user.uid)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  const openNew = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFile(null)
    setError('')
    setFormOpen(true)
  }

  const openEdit = (a: Assignment) => {
    setEditing(a)
    setForm({
      courseId: a.courseId,
      title: a.title,
      description: a.description,
      instructions: a.instructions ?? '',
      dueDate: toDateInputValue(a.dueDate),
      totalMarks: String(a.totalMarks ?? 100),
    })
    setFile(null)
    setError('')
    setFormOpen(true)
  }

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) setFile(f)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!form.courseId || !form.title.trim()) {
      setError('A course and a title are required.')
      return
    }
    setSaving(true)
    setError('')
    try {
      let fileUrl = editing?.fileUrl ?? ''
      if (file) {
        const storageRef = ref(storage, `courses/${form.courseId}/assignments/${Date.now()}-${file.name}`)
        await uploadBytes(storageRef, file)
        fileUrl = await getDownloadURL(storageRef)
      }
      const payload = {
        courseId: form.courseId,
        instructorId: user.uid,
        title: form.title.trim(),
        description: form.description.trim(),
        instructions: form.instructions.trim(),
        fileUrl,
        dueDate: form.dueDate ? new Date(form.dueDate) : null,
        totalMarks: Number(form.totalMarks) || 0,
        createdBy: user.uid,
      }
      if (editing) {
        await updateDoc(doc(db, 'assignments', editing.id), payload)
      } else {
        await addDoc(collection(db, 'assignments'), { ...payload, createdAt: serverTimestamp() })
      }
      setFormOpen(false)
      await loadAssignments(user.uid)
    } catch {
      setError('Could not save the assignment. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || !user) return
    await deleteDoc(doc(db, 'assignments', deleteTarget.id))
    setDeleteTarget(null)
    await loadAssignments(user.uid)
  }

  const courseName = (courseId: string) => courses.find((c) => c.id === courseId)?.title ?? 'Course'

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
          <h1 className="text-2xl font-bold text-gray-900">Assignments</h1>
          <p className="text-sm text-gray-500">Create and manage assignments for your courses.</p>
        </div>
        <Button onClick={openNew}>
          <Plus className="mr-2 h-4 w-4" /> New Assignment
        </Button>
      </div>

      {assignments.length === 0 ? (
        <EmptyState title="No assignments yet" description="Create your first assignment for one of your courses." />
      ) : (
        <div className="space-y-3">
          {assignments.map((a) => (
            <Card key={a.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">{a.title}</h2>
                  <p className="text-xs text-gray-500">{courseName(a.courseId)}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-gray-600">{a.description}</p>
                  <p className="mt-1 text-sm text-gray-700">
                    Due {fmtDate(a.dueDate) || 'no due date'} · {Number(a.totalMarks ?? 0)} marks
                  </p>
                  {a.fileUrl && (
                    <a href={a.fileUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-indigo-600">
                      Attached file
                    </a>
                  )}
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

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Assignment' : 'New Assignment'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="asg-course">Course</label>
            <Select id="asg-course" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
              <option value="">Select a course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="asg-title">Title</label>
            <Input id="asg-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Assignment title" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="asg-desc">Description</label>
            <Textarea id="asg-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What should students do?" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="asg-instructions">Instructions (optional)</label>
            <Textarea id="asg-instructions" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} placeholder="Submission instructions" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="asg-due">Due date</label>
              <Input id="asg-due" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="asg-marks">Total marks</label>
              <Input id="asg-marks" type="number" min="0" value={form.totalMarks} onChange={(e) => setForm({ ...form, totalMarks: e.target.value })} />
            </div>
          </div>
          <div>
            <span className="mb-1 block text-sm font-medium text-gray-700">Attachment (optional)</span>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
              <Upload className="h-4 w-4" /> {file ? file.name : editing?.fileUrl ? 'Replace file' : 'Upload file'}
              <input type="file" className="hidden" onChange={handleFile} />
            </label>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save assignment'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Delete assignment?">
        <p className="text-sm text-gray-600">
          This will permanently delete “{deleteTarget?.title}”. Student submissions for it will remain in the
          Submissions list. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={() => void confirmDelete()}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
