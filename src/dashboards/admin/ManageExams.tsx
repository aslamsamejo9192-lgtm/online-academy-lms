import { useEffect, useState } from 'react'
import { collection, deleteDoc, doc, getDocs, query, updateDoc, where } from 'firebase/firestore'
import { Eye, EyeOff, Trash2 } from 'lucide-react'
import { db } from '../../lib/firebase'
import { Badge, Button, Card, EmptyState, Modal, Skeleton } from '../../components/ui'

interface Exam {
  id: string
  title: string
  courseId?: string
  durationMinutes?: number
  totalMarks?: number
  isPublished?: boolean
  createdBy?: string
}

export default function ManageExams() {
  const [loading, setLoading] = useState(true)
  const [exams, setExams] = useState<Exam[]>([])
  const [courseNames, setCourseNames] = useState<Map<string, string>>(new Map())
  const [deleteTarget, setDeleteTarget] = useState<Exam | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = async () => {
    const [examsSnap, coursesSnap] = await Promise.all([
      getDocs(collection(db, 'exams')),
      getDocs(collection(db, 'courses')),
    ])
    const names = new Map<string, string>()
    coursesSnap.docs.forEach((d) => names.set(d.id, String((d.data() as { title?: string }).title ?? '')))
    setCourseNames(names)
    const rows = examsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Exam, 'id'>) }))
    rows.sort((a, b) => a.title.localeCompare(b.title))
    setExams(rows)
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

  const togglePublish = async (exam: Exam) => {
    setBusyId(exam.id)
    try {
      await updateDoc(doc(db, 'exams', exam.id), { isPublished: !exam.isPublished })
      setExams((prev) => prev.map((e) => (e.id === exam.id ? { ...e, isPublished: !e.isPublished } : e)))
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const targetId = deleteTarget.id
    const qSnap = await getDocs(query(collection(db, 'questions'), where('examId', '==', targetId)))
    await Promise.all(qSnap.docs.map((d) => deleteDoc(doc(db, 'questions', d.id))))
    await deleteDoc(doc(db, 'exams', targetId))
    setExams((prev) => prev.filter((e) => e.id !== targetId))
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
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Exams</h1>
        <p className="text-sm text-gray-500">{exams.length} exam{exams.length === 1 ? '' : 's'} on the academy.</p>
      </div>

      {exams.length === 0 ? (
        <EmptyState title="No exams yet" description="Exams created by instructors will appear here." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {exams.map((exam) => (
            <Card key={exam.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">{exam.title}</h2>
                  <p className="mt-1 text-xs text-gray-500">
                    {exam.courseId ? courseNames.get(exam.courseId) ?? 'Course' : 'No course linked'}
                  </p>
                  <p className="mt-1 text-sm text-gray-700">
                    {Number(exam.durationMinutes ?? 0)} min · {Number(exam.totalMarks ?? 0)} marks
                  </p>
                </div>
                <Badge>{exam.isPublished ? 'Published' : 'Draft'}</Badge>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => void togglePublish(exam)} disabled={busyId === exam.id}>
                  {exam.isPublished ? <EyeOff className="mr-1 h-4 w-4" /> : <Eye className="mr-1 h-4 w-4" />}
                  {exam.isPublished ? 'Unpublish' : 'Publish'}
                </Button>
                <Button variant="outline" onClick={() => setDeleteTarget(exam)}>
                  <Trash2 className="mr-1 h-4 w-4" /> Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Delete exam?">
        <p className="text-sm text-gray-600">
          This will permanently delete “{deleteTarget?.title}” and all its questions. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={() => void confirmDelete()}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
