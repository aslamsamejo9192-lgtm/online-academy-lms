import { useEffect, useState } from 'react'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { Card, EmptyState, Input, Modal, Skeleton } from '../../components/ui'

interface Student {
  uid: string
  name: string
  email: string
  phone?: string
  createdAt?: unknown
}

interface Enrollment {
  id: string
  courseId: string
  courseTitle?: string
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

export default function ManageStudents() {
  const [loading, setLoading] = useState(true)
  const [students, setStudents] = useState<Student[]>([])
  const [search, setSearch] = useState('')
  const [viewing, setViewing] = useState<Student | null>(null)
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [loadingEnrollments, setLoadingEnrollments] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'users'), where('role', '==', 'student')))
        const rows = snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<Student, 'uid'>) }))
        rows.sort((a, b) => a.name.localeCompare(b.name))
        if (!cancelled) setStudents(rows)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const viewEnrollments = async (student: Student) => {
    setViewing(student)
    setLoadingEnrollments(true)
    try {
      const snap = await getDocs(query(collection(db, 'enrollments'), where('studentId', '==', student.uid)))
      setEnrollments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Enrollment, 'id'>) })))
    } finally {
      setLoadingEnrollments(false)
    }
  }

  const filtered = students.filter((s) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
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
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Students</h1>
        <p className="text-sm text-gray-500">{students.length} student{students.length === 1 ? '' : 's'} registered.</p>
      </div>

      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email…" />

      {filtered.length === 0 ? (
        <EmptyState
          title={students.length === 0 ? 'No students yet' : 'No matching students'}
          description={students.length === 0 ? 'Students will appear here once they register.' : 'Try a different search.'}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => (
            <Card key={s.uid}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">{s.name}</h2>
                  <p className="truncate text-sm text-gray-500">{s.email}</p>
                  {s.phone && <p className="text-sm text-gray-500">{s.phone}</p>}
                  <p className="text-xs text-gray-400">Joined {fmtDate(s.createdAt) || '—'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void viewEnrollments(s)}
                  className="rounded-lg border px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  View enrollments
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={viewing !== null} onClose={() => setViewing(null)} title={`Enrollments — ${viewing?.name ?? ''}`}>
        {loadingEnrollments ? (
          <div className="space-y-2">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        ) : enrollments.length === 0 ? (
          <EmptyState title="No enrollments" description="This student has not enrolled in any course yet." />
        ) : (
          <ul className="divide-y">
            {enrollments.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                <p className="text-sm font-medium text-gray-900">{e.courseTitle ?? e.courseId}</p>
                <p className="text-xs text-gray-500">{fmtDate(e.createdAt) || ''}</p>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  )
}
