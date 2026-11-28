import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { collection, deleteDoc, doc, getDocs, query, updateDoc, where } from 'firebase/firestore'
import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { db } from '../../lib/firebase'
import { Badge, Button, Card, EmptyState, Modal, Skeleton } from '../../components/ui'

interface Course {
  id: string
  title: string
  categoryName?: string
  level?: string
  price?: number
  isFree?: boolean
  isPublished?: boolean
  isArchived?: boolean
}

export default function TeacherCourses() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [courses, setCourses] = useState<Course[]>([])
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = async () => {
    if (!user) return
    setLoading(true)
    try {
      const snap = await getDocs(query(collection(db, 'courses'), where('instructorId', '==', user.uid)))
      setCourses(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) })),
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  const togglePublish = async (course: Course) => {
    setBusyId(course.id)
    try {
      await updateDoc(doc(db, 'courses', course.id), { isPublished: !course.isPublished })
      setCourses((prev) =>
        prev.map((c) => (c.id === course.id ? { ...c, isPublished: !c.isPublished } : c)),
      )
    } finally {
      setBusyId(null)
    }
  }

  const toggleArchive = async (course: Course) => {
    setBusyId(course.id)
    try {
      await updateDoc(doc(db, 'courses', course.id), { isArchived: !course.isArchived })
      setCourses((prev) =>
        prev.map((c) => (c.id === course.id ? { ...c, isArchived: !c.isArchived } : c)),
      )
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
        <Skeleton className="h-10 w-48" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Courses</h1>
          <p className="text-sm text-gray-500">{courses.length} course{courses.length === 1 ? '' : 's'}</p>
        </div>
        <Button onClick={() => navigate('/teacher/courses/new')}>
          <Plus className="mr-2 h-4 w-4" /> New Course
        </Button>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          title="No courses yet"
          description="Create your first course to start teaching."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {courses.map((course) => (
            <Card key={course.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-gray-900">{course.title}</h2>
                  <p className="mt-1 text-xs text-gray-500">
                    {[course.categoryName, course.level].filter(Boolean).join(' · ') || 'No category'}
                  </p>
                  <p className="mt-1 text-sm font-medium text-gray-800">
                    {course.isFree ? 'Free' : `Rs ${Number(course.price ?? 0).toLocaleString()}`}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge>{course.isArchived ? 'Archived' : course.isPublished ? 'Published' : 'Draft'}</Badge>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => togglePublish(course)}
                  disabled={busyId === course.id}
                >
                  {course.isPublished ? <EyeOff className="mr-1 h-4 w-4" /> : <Eye className="mr-1 h-4 w-4" />}
                  {course.isPublished ? 'Unpublish' : 'Publish'}
                </Button>
                <Button variant="outline" onClick={() => toggleArchive(course)} disabled={busyId === course.id}>
                  {course.isArchived ? 'Unarchive' : 'Archive'}
                </Button>
                <Link to={`/teacher/courses/${course.id}`}>
                  <Button variant="outline">
                    <Pencil className="mr-1 h-4 w-4" /> Edit
                  </Button>
                </Link>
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
          This will permanently delete “{deleteTarget?.title}”. Lessons, materials and exams linked to it
          will no longer be reachable from the course. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button onClick={() => void confirmDelete()} disabled={busyId !== null}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  )
}
