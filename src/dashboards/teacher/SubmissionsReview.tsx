import { useEffect, useState } from 'react'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { useAuth } from '../../lib/auth'
import { db } from '../../lib/firebase'
import { Badge, Button, Card, EmptyState, Modal, Select, Skeleton } from '../../components/ui'
import GradeSubmission from '../../features/assignments/GradeSubmission'

interface Submission {
  id: string
  assignmentId: string
  assignmentTitle?: string
  courseId: string
  studentId: string
  studentName?: string
  status?: string
  marks?: number
  submittedAt?: unknown
  fileUrl?: string
  textAnswer?: string
}

function fmtDate(v: unknown): string {
  if (!v) return ''
  const d =
    typeof v === 'object' && v !== null && 'toDate' in v && typeof (v as { toDate: () => Date }).toDate === 'function'
      ? (v as { toDate: () => Date }).toDate()
      : new Date(v as string | number)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString()
}

export default function SubmissionsReview() {
  const { user } = useAuth()
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'ungraded' | 'graded'>('ungraded')
  const [grading, setGrading] = useState<Submission | null>(null)

  const load = async (uid: string) => {
    const courseSnap = await getDocs(query(collection(db, 'courses'), where('instructorId', '==', uid)))
    const courseIds = new Set(courseSnap.docs.map((d) => d.id))
    const subsSnap = await getDocs(collection(db, 'submissions'))
    const rows = subsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Submission, 'id'>) }))
      .filter((s) => courseIds.has(s.courseId))
    rows.sort((a, b) => {
      const ta = a.submittedAt as { toMillis?: () => number } | undefined
      const tb = b.submittedAt as { toMillis?: () => number } | undefined
      return (tb?.toMillis?.() ?? 0) - (ta?.toMillis?.() ?? 0)
    })
    setSubmissions(rows)
  }

  useEffect(() => {
    if (!user) return
    let cancelled = false
    const run = async () => {
      try {
        await load(user.uid)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [user])

  const filtered = submissions.filter((s) => {
    if (filter === 'ungraded') return s.status !== 'graded'
    if (filter === 'graded') return s.status === 'graded'
    return true
  })

  const handleGraded = async () => {
    setGrading(null)
    if (user) await load(user.uid)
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
          <h1 className="text-2xl font-bold text-gray-900">Submissions</h1>
          <p className="text-sm text-gray-500">
            {submissions.filter((s) => s.status !== 'graded').length} ungraded · {submissions.length} total
          </p>
        </div>
        <div className="w-full sm:w-48">
          <Select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
            <option value="ungraded">Ungraded only</option>
            <option value="graded">Graded only</option>
            <option value="all">All submissions</option>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={filter === 'ungraded' ? 'No ungraded submissions' : 'No submissions yet'}
          description={
            filter === 'ungraded'
              ? 'All submissions have been graded, or none have arrived yet.'
              : 'Student submissions for your courses will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => (
            <Card key={s.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">
                    {s.assignmentTitle ?? 'Assignment'}
                  </h2>
                  <p className="text-sm text-gray-600">
                    {s.studentName ?? 'Student'} · Submitted {fmtDate(s.submittedAt) || '—'}
                  </p>
                  {s.textAnswer && <p className="mt-2 line-clamp-3 text-sm text-gray-700">{s.textAnswer}</p>}
                  {s.fileUrl && (
                    <a href={s.fileUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm font-medium text-indigo-600">
                      View submitted file
                    </a>
                  )}
                  {s.status === 'graded' && (
                    <p className="mt-1 text-sm font-medium text-green-700">
                      Graded: {s.marks ?? 0} marks
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <Badge>{s.status === 'graded' ? 'Graded' : 'Pending'}</Badge>
                  <Button onClick={() => setGrading(s)}>
                    {s.status === 'graded' ? 'Re-grade' : 'Grade'}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={grading !== null} onClose={() => setGrading(null)} title={`Grade — ${grading?.assignmentTitle ?? 'Assignment'}`}>
        {grading && <GradeSubmission submissionId={grading.id} onGraded={() => void handleGraded()} />}
      </Modal>
    </div>
  )
}
