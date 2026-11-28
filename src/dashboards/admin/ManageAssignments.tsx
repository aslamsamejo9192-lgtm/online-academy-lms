import { useEffect, useState } from 'react'
import { collection, deleteDoc, doc, getDocs } from 'firebase/firestore'
import { Trash2 } from 'lucide-react'
import { db } from '../../lib/firebase'
import { Button, Card, EmptyState, Modal, Skeleton } from '../../components/ui'

interface Assignment {
  id: string
  courseId: string
  title: string
  description: string
  dueDate?: unknown
  totalMarks?: number
  createdBy?: string
}

function fmtDate(v: unknown): string {
  if (!v) return ''
  const d =
    typeof v === 'object' && v !== null && 'toDate' in v && typeof (v as { toDate: () => Date }).toDate === 'function'
      ? (v as { toDate: () => Date }).toDate()
      : new Date(v as string | number)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString()
}

export default function ManageAssignments() {
  const [loading, setLoading] = useState(true)
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [courseNames, setCourseNames] = useState<Map<string, string>>(new Map())
  const [deleteTarget, setDeleteTarget] = useState<Assignment | null>(null)

  const load = async () => {
    const [asgSnap, coursesSnap] = await Promise.all([
      getDocs(collection(db, 'assignments')),
      getDocs(collection(db, 'courses')),
    ])
    const names = new Map<string, string>()
    coursesSnap.docs.forEach((d) => names.set(d.id, String((d.data() as { title?: string }).title ?? '')))
    setCourseNames(names)
    const rows = asgSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Assignment, 'id'>) }))
    rows.sort((a, b) => a.title.localeCompare(b.title))
    setAssignments(rows)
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

  const confirmDelete = async () => {
    if (!deleteTarget) return
    await deleteDoc(doc(db, 'assignments', deleteTarget.id))
    setAssignments((prev) => prev.filter((a) => a.id !== deleteTarget.id))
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
        <h1 className="text-2xl font-bold text-gray-900">Assignments</h1>
        <p className="text-sm text-gray-500">{assignments.length} assignment{assignments.length === 1 ? '' : 's'} on the academy.</p>
      </div>

      {assignments.length === 0 ? (
        <EmptyState title="No assignments yet" description="Assignments created by instructors will appear here." />
      ) : (
        <div className="space-y-3">
          {assignments.map((a) => (
            <Card key={a.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">{a.title}</h2>
                  <p className="text-xs text-gray-500">{courseNames.get(a.courseId) ?? 'Course'}</p>
                  <p className="mt-1 line-clamp-2 text-sm text-gray-600">{a.description}</p>
                  <p className="mt-1 text-sm text-gray-700">
                    Due {fmtDate(a.dueDate) || 'no due date'} · {Number(a.totalMarks ?? 0)} marks
                  </p>
                </div>
                <Button variant="outline" onClick={() => setDeleteTarget(a)}>
                  <Trash2 className="mr-1 h-4 w-4" /> Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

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
