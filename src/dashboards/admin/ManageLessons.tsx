import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from 'firebase/firestore'
import { Pencil, Trash2 } from 'lucide-react'
import { db } from '../../lib/firebase'
import { Button, Card, EmptyState, Input, Modal, Select, Skeleton } from '../../components/ui'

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
  durationMinutes?: number
  order?: number
  isFreePreview?: boolean
}

export default function ManageLessons() {
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [loadingLessons, setLoadingLessons] = useState(false)
  const [editTarget, setEditTarget] = useState<Lesson | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editSection, setEditSection] = useState('')
  const [editType, setEditType] = useState<Lesson['type']>('video')
  const [editVideoUrl, setEditVideoUrl] = useState('')
  const [editDuration, setEditDuration] = useState('')
  const [editOrder, setEditOrder] = useState('')
  const [editFreePreview, setEditFreePreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Lesson | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const snap = await getDocs(collection(db, 'courses'))
        if (!cancelled) {
          setCourses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as { title: string }) })))
        }
      } finally {
        if (!cancelled) setLoadingCourses(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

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

  const openEdit = (lesson: Lesson) => {
    setEditTarget(lesson)
    setEditTitle(lesson.title)
    setEditSection(lesson.section)
    setEditType(lesson.type)
    setEditVideoUrl(lesson.videoUrl ?? '')
    setEditDuration(String(lesson.durationMinutes ?? ''))
    setEditOrder(String(lesson.order ?? ''))
    setEditFreePreview(Boolean(lesson.isFreePreview))
    setError('')
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!editTarget) return
    if (!editTitle.trim()) {
      setError('A title is required.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updateDoc(doc(db, 'lessons', editTarget.id), {
        title: editTitle.trim(),
        section: editSection.trim() || 'General',
        type: editType,
        videoUrl: editVideoUrl.trim(),
        durationMinutes: Number(editDuration) || 0,
        order: Number(editOrder) || 0,
        isFreePreview: editFreePreview,
      })
      setEditTarget(null)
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
      <h1 className="text-2xl font-bold text-gray-900">Lessons</h1>

      <Card>
        <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="admin-lesson-course">Course</label>
        <Select id="admin-lesson-course" value={selectedCourseId} onChange={(e) => handleCourseChange(e.target.value)}>
          <option value="">Select a course</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </Select>
      </Card>

      {!selectedCourseId ? (
        <EmptyState title="No course selected" description="Pick a course to see and manage its lessons." />
      ) : loadingLessons ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : lessons.length === 0 ? (
        <EmptyState title="No lessons yet" description="This course has no lessons." />
      ) : (
        <Card>
          <ul className="divide-y">
            {lessons.map((lesson) => (
              <li key={lesson.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900">{lesson.title}</p>
                  <p className="text-xs text-gray-500">
                    {lesson.section} · {lesson.type}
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
      )}

      <Modal open={editTarget !== null} onClose={() => setEditTarget(null)} title="Edit Lesson">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="al-title">Title</label>
            <Input id="al-title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="al-section">Section</label>
            <Input id="al-section" value={editSection} onChange={(e) => setEditSection(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="al-type">Type</label>
            <Select id="al-type" value={editType} onChange={(e) => setEditType(e.target.value as Lesson['type'])}>
              <option value="video">Video</option>
              <option value="pdf">PDF</option>
              <option value="text">Text</option>
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="al-videourl">Video URL</label>
            <Input id="al-videourl" value={editVideoUrl} onChange={(e) => setEditVideoUrl(e.target.value)} placeholder="https://…" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="al-duration">Duration (min)</label>
              <Input id="al-duration" type="number" min="0" value={editDuration} onChange={(e) => setEditDuration(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="al-order">Order</label>
              <Input id="al-order" type="number" min="0" value={editOrder} onChange={(e) => setEditOrder(e.target.value)} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={editFreePreview} onChange={(e) => setEditFreePreview(e.target.checked)} className="h-4 w-4" />
            Free preview
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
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
