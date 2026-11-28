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

interface Lesson {
  id: string
  courseId: string
  title: string
  section: string
  type: 'video' | 'pdf' | 'text'
  videoUrl?: string
  videoType?: 'youtube' | 'file'
  fileUrl?: string
  durationMinutes?: number
  order?: number
  isFreePreview?: boolean
}

const EMPTY_FORM = {
  title: '',
  section: '',
  type: 'video' as Lesson['type'],
  videoUrl: '',
  videoType: 'youtube' as 'youtube' | 'file',
  durationMinutes: '',
  order: '',
  isFreePreview: false,
  textContent: '',
}

export default function LessonManager() {
  const { user } = useAuth()
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [loadingLessons, setLoadingLessons] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Lesson | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Lesson | null>(null)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    const load = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'courses'), where('instructorId', '==', user.uid)))
        if (!cancelled) setCourses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as { title: string }) })))
      } finally {
        if (!cancelled) setLoadingCourses(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  const loadLessons = async (courseId: string) => {
    setLoadingLessons(true)
    try {
      const snap = await getDocs(query(collection(db, 'lessons'), where('courseId', '==', courseId)))
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lesson, 'id'>) }))
      rows.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      setLessons(rows)
    } finally {
      setLoadingLessons(false)
    }
  }

  const handleCourseChange = (courseId: string) => {
    setSelectedCourseId(courseId)
    setLessons([])
    if (courseId) void loadLessons(courseId)
  }

  const openNew = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFile(null)
    setError('')
    setFormOpen(true)
  }

  const openEdit = (lesson: Lesson) => {
    setEditing(lesson)
    setForm({
      title: lesson.title,
      section: lesson.section,
      type: lesson.type,
      videoUrl: lesson.videoUrl ?? '',
      videoType: lesson.videoType ?? 'youtube',
      durationMinutes: String(lesson.durationMinutes ?? ''),
      order: String(lesson.order ?? ''),
      isFreePreview: Boolean(lesson.isFreePreview),
      textContent: '',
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
    if (!selectedCourseId || !form.title.trim()) {
      setError('A lesson title is required.')
      return
    }
    setSaving(true)
    setError('')
    try {
      let fileUrl = editing?.fileUrl ?? ''
      let videoUrl = form.type === 'video' && form.videoType === 'youtube' ? form.videoUrl.trim() : ''
      if (file) {
        const storageRef = ref(
          storage,
          `courses/${selectedCourseId}/lessons/${Date.now()}-${file.name}`,
        )
        await uploadBytes(storageRef, file)
        const url = await getDownloadURL(storageRef)
        if (form.type === 'video' && form.videoType === 'file') videoUrl = url
        else fileUrl = url
      }

      const payload = {
        courseId: selectedCourseId,
        instructorId: user?.uid ?? '',
        title: form.title.trim(),
        section: form.section.trim() || 'General',
        type: form.type,
        videoUrl,
        ...(form.type === 'video' ? { videoType: form.videoType } : {}),
        fileUrl,
        durationMinutes: Number(form.durationMinutes) || 0,
        order: Number(form.order) || 0,
        isFreePreview: form.isFreePreview,
        ...(form.type === 'text' ? { content: form.textContent } : {}),
        updatedAt: serverTimestamp(),
      }

      if (editing) {
        await updateDoc(doc(db, 'lessons', editing.id), payload)
      } else {
        await addDoc(collection(db, 'lessons'), { ...payload, createdAt: serverTimestamp() })
      }
      setFormOpen(false)
      await loadLessons(selectedCourseId)
    } catch {
      setError('Could not save the lesson. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    await deleteDoc(doc(db, 'lessons', deleteTarget.id))
    setDeleteTarget(null)
    await loadLessons(selectedCourseId)
  }

  const sections = [...new Set(lessons.map((l) => l.section))]

  if (loadingCourses) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lessons</h1>
          <p className="text-sm text-gray-500">Sections and lessons for your courses.</p>
        </div>
        <Button onClick={openNew} disabled={!selectedCourseId}>
          <Plus className="mr-2 h-4 w-4" /> New Lesson
        </Button>
      </div>

      <Card>
        <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="lesson-course">
          Course
        </label>
        <Select id="lesson-course" value={selectedCourseId} onChange={(e) => handleCourseChange(e.target.value)}>
          <option value="">Select a course</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </Select>
      </Card>

      {!selectedCourseId ? (
        <EmptyState title="No course selected" description="Pick one of your courses to manage its lessons." />
      ) : loadingLessons ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : lessons.length === 0 ? (
        <EmptyState title="No lessons yet" description="Add the first lesson for this course." />
      ) : (
        <div className="space-y-5">
          {sections.map((section) => (
            <Card key={section}>
              <h2 className="mb-3 text-base font-semibold text-gray-900">{section}</h2>
              <ul className="divide-y">
                {lessons
                  .filter((l) => l.section === section)
                  .map((lesson) => (
                    <li key={lesson.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900">{lesson.title}</p>
                        <p className="text-xs text-gray-500">
                          {lesson.type}
                          {lesson.durationMinutes ? ` · ${lesson.durationMinutes} min` : ''}
                          {lesson.isFreePreview ? ' · Free preview' : ''}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" onClick={() => openEdit(lesson)}>
                          <Pencil className="mr-1 h-4 w-4" /> Edit
                        </Button>
                        <Button variant="outline" onClick={() => setDeleteTarget(lesson)}>
                          <Trash2 className="mr-1 h-4 w-4" /> Delete
                        </Button>
                      </div>
                    </li>
                  ))}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Lesson' : 'New Lesson'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="lesson-title">Title</label>
            <Input id="lesson-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Lesson title" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="lesson-section">Section</label>
            <Input id="lesson-section" value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} placeholder="e.g. Chapter 1" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="lesson-type">Type</label>
            <Select id="lesson-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Lesson['type'] })}>
              <option value="video">Video</option>
              <option value="pdf">PDF</option>
              <option value="text">Text</option>
            </Select>
          </div>
          {form.type === 'video' && (
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="lesson-videotype">Video source</label>
              <Select id="lesson-videotype" value={form.videoType} onChange={(e) => setForm({ ...form, videoType: e.target.value as 'youtube' | 'file' })}>
                <option value="youtube">YouTube link</option>
                <option value="file">Upload video file</option>
              </Select>
              {form.videoType === 'youtube' ? (
                <Input
                  value={form.videoUrl}
                  onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=…"
                />
              ) : (
                <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                  <Upload className="h-4 w-4" /> {file ? file.name : 'Upload video file'}
                  <input type="file" accept="video/*" className="hidden" onChange={handleFile} />
                </label>
              )}
            </div>
          )}
          {form.type === 'pdf' && (
            <div>
              <span className="mb-1 block text-sm font-medium text-gray-700">PDF file</span>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                <Upload className="h-4 w-4" /> {file ? file.name : editing?.fileUrl ? 'Replace PDF' : 'Upload PDF'}
                <input type="file" accept="application/pdf" className="hidden" onChange={handleFile} />
              </label>
            </div>
          )}
          {form.type === 'text' && (
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="lesson-text">Text content</label>
              <Textarea id="lesson-text" value={form.textContent} onChange={(e) => setForm({ ...form, textContent: e.target.value })} placeholder="Lesson text…" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="lesson-duration">Duration (min)</label>
              <Input id="lesson-duration" type="number" min="0" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="lesson-order">Order</label>
              <Input id="lesson-order" type="number" min="0" value={form.order} onChange={(e) => setForm({ ...form, order: e.target.value })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form.isFreePreview} onChange={(e) => setForm({ ...form, isFreePreview: e.target.checked })} className="h-4 w-4" />
            Free preview
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save lesson'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Delete lesson?">
        <p className="text-sm text-gray-600">This will permanently delete “{deleteTarget?.title}”. This cannot be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={() => void confirmDelete()}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
