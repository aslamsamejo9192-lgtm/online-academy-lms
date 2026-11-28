import { useEffect, useState } from 'react'
import { collection, deleteDoc, doc, getDocs, updateDoc } from 'firebase/firestore'
import { Eye, EyeOff, Trash2 } from 'lucide-react'
import { db } from '../../lib/firebase'
import { Badge, Button, Card, EmptyState, Modal, Skeleton } from '../../components/ui'

interface Course {
  id: string
  title: string
  instructorName?: string
  categoryName?: string
  level?: string
  price?: number
  isFree?: boolean
  isPublished?: boolean
  isArchived?: boolean
}

export default function ManageCourses() {
  const [loading, setLoading] = useState(true)
  const [courses, setCourses] = useState<Course[]>([])
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = async () => {
    const snap = await getDocs(collection(db, 'courses'))
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) }))
    rows.sort((a, b) => a.title.localeCompare(b.title))
    setCourses(rows)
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

  const patch = async (course: Course, fields: Partial<Course>) => {
    setBusyId(course.id)
    try {
      await updateDoc(doc(db, 'courses', course.id), fields)
      setCourses((prev) => prev.map((c) => (c.id === course.id ? { ...c, ...fields } : c)))
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    try {
      await deleteDoc(doc(db, 'courses', deleteTarget.id))
      setCourses((prev) => prev.filter((c) => c.id !== deleteTarget.id))
      setDeleteTarget(null)
    } finally {
      setBusyId(null)
    }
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
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Courses</h1>
        <p className="text-sm text-gray-500">{courses.length} course{courses.length === 1 ? '' : 's'} on the academy.</p>
      </div>

      {courses.length === 0 ? (
        <EmptyState title="No courses yet" description="Courses created by instructors will appear here." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {courses.map((course) => (
            <Card key={course.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">{course.title}</h2>
                  <p className="mt-1 text-xs text-gray-500">
                    {[course.instructorName, course.categoryName, course.level].filter(Boolean).join(' · ') || '—'}
                  </p>
                  <p className="mt-1 text-sm font-medium text-gray-800">
                    {course.isFree ? 'Free' : `Rs ${Number(course.price ?? 0).toLocaleString()}`}
                  </p>
                </div>
                <Badge>{course.isArchived ? 'Archived' : course.isPublished ? 'Published' : 'Draft'}</Badge>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => void patch(course, { isPublished: !course.isPublished })} disabled={busyId === course.id}>
                  {course.isPublished ? <EyeOff className="mr-1 h-4 w-4" /> : <Eye className="mr-1 h-4 w-4" />}
                  {course.isPublished ? 'Unpublish' : 'Publish'}
                </Button>
                <Button variant="outline" onClick={() => void patch(course, { isArchived: !course.isArchived })} disabled={busyId === course.id}>
                  {course.isArchived ? 'Unarchive' : 'Archive'}
                </Button>
                <Button variant="outline" onClick={() => setDeleteTarget(course)}>
                  <Trash2 className="mr-1 h-4 w-4" /> Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Delete course?">
        <p className="text-sm text-gray-600">
          This will permanently delete “{deleteTarget?.title}” for all students. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={() => void confirmDelete()} disabled={busyId !== null}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
