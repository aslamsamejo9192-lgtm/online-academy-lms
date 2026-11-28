import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { BookOpen, Users, Inbox, ClipboardList } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { db } from '../../lib/firebase'
import { Badge, Card, EmptyState, Skeleton, StatCard } from '../../components/ui'

interface RecentItem {
  id: string
  title: string
  meta: string
  badge?: string
}

function fmtDate(v: unknown): string {
  if (!v) return ''
  const d =
    typeof v === 'object' && v !== null && 'toDate' in v && typeof (v as { toDate: () => Date }).toDate === 'function'
      ? (v as { toDate: () => Date }).toDate()
      : new Date(v as string | number)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString()
}

export default function TeacherOverview() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [courseCount, setCourseCount] = useState(0)
  const [studentCount, setStudentCount] = useState(0)
  const [pendingCount, setPendingCount] = useState(0)
  const [upcomingExams, setUpcomingExams] = useState<RecentItem[]>([])
  const [recentEnrollments, setRecentEnrollments] = useState<RecentItem[]>([])
  const [recentSubmissions, setRecentSubmissions] = useState<RecentItem[]>([])

  useEffect(() => {
    if (!user) return
    let cancelled = false
    const load = async () => {
      setLoading(true)
      try {
        const coursesSnap = await getDocs(
          query(collection(db, 'courses'), where('instructorId', '==', user.uid)),
        )
        const myCourses: Array<Record<string, unknown> & { id: string }> =
          coursesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }))
        const courseIds = new Set(myCourses.map((c) => c.id))

        const enrollSnap = await getDocs(collection(db, 'enrollments'))
        const myEnrollments: Array<Record<string, unknown> & { id: string }> = enrollSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as Record<string, unknown> & { id: string })
          .filter((e) => courseIds.has(String(e.courseId)))
        const studentIds = new Set(myEnrollments.map((e) => String(e.studentId)))

        const subsSnap = await getDocs(collection(db, 'submissions'))
        const mySubs: Array<Record<string, unknown> & { id: string }> = subsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as Record<string, unknown> & { id: string })
          .filter((s) => courseIds.has(String(s.courseId)))
        const pending = mySubs.filter((s) => s.status !== 'graded')

        const examsSnap = await getDocs(
          query(collection(db, 'exams'), where('createdBy', '==', user.uid)),
        )
        const exams: Array<Record<string, unknown> & { id: string }> = examsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as Record<string, unknown> & { id: string })
          .filter((e) => e.isPublished)
          .sort((a, b) => {
            const ta = a.createdAt as { toMillis?: () => number } | undefined
            const tb = b.createdAt as { toMillis?: () => number } | undefined
            return (tb?.toMillis?.() ?? 0) - (ta?.toMillis?.() ?? 0)
          })
          .slice(0, 5)

        if (cancelled) return
        setCourseCount(myCourses.length)
        setStudentCount(studentIds.size)
        setPendingCount(pending.length)
        setUpcomingExams(
          exams.map((e) => ({
            id: e.id,
            title: String(e.title ?? 'Untitled exam'),
            meta: `${Number(e.durationMinutes ?? 0)} min · ${Number(e.totalMarks ?? 0)} marks`,
            badge: 'Published',
          })),
        )
        const byTime = (a: Record<string, unknown>, b: Record<string, unknown>) => {
          const ta = a.createdAt as { toMillis?: () => number } | undefined
          const tb = b.createdAt as { toMillis?: () => number } | undefined
          return (tb?.toMillis?.() ?? 0) - (ta?.toMillis?.() ?? 0)
        }
        setRecentEnrollments(
          [...myEnrollments].sort(byTime).slice(0, 5).map((e) => ({
            id: e.id,
            title: String(e.courseTitle ?? e.courseId ?? 'Course'),
            meta: fmtDate(e.createdAt) || 'Enrolled',
          })),
        )
        setRecentSubmissions(
          [...mySubs].sort(byTime).slice(0, 5).map((s) => ({
            id: s.id,
            title: String(s.assignmentTitle ?? s.assignmentId ?? 'Assignment'),
            meta: fmtDate(s.submittedAt ?? s.createdAt) || 'Submitted',
            badge: s.status === 'graded' ? 'Graded' : 'Pending',
          })),
        )
      } catch {
        // Keep zeros / empty lists on error; never invent data.
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-48" />
      </div>
    )
  }

  const renderList = (items: RecentItem[], emptyTitle: string, emptyDesc: string): ReactNode =>
    items.length === 0 ? (
      <EmptyState title={emptyTitle} description={emptyDesc} />
    ) : (
      <ul className="divide-y">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-gray-900">{item.title}</p>
              <p className="text-xs text-gray-500">{item.meta}</p>
            </div>
            {item.badge && <Badge>{item.badge}</Badge>}
          </li>
        ))}
      </ul>
    )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Teacher Overview</h1>
        <p className="text-sm text-gray-500">Your courses, students and grading at a glance.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="My Courses" value={courseCount} icon={<BookOpen className="h-5 w-5" />} />
        <StatCard title="Enrolled Students" value={studentCount} icon={<Users className="h-5 w-5" />} />
        <StatCard title="Pending Submissions" value={pendingCount} icon={<Inbox className="h-5 w-5" />} />
        <StatCard title="Published Exams" value={upcomingExams.length} icon={<ClipboardList className="h-5 w-5" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-900">Recent Enrollments</h2>
            <Link to="/teacher/students" className="text-sm font-medium text-indigo-600">
              View students
            </Link>
          </div>
          {renderList(recentEnrollments, 'No enrollments yet', 'Students will appear here once they enroll in your courses.')}
        </Card>
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-900">Recent Submissions</h2>
            <Link to="/teacher/submissions" className="text-sm font-medium text-indigo-600">
              Review all
            </Link>
          </div>
          {renderList(recentSubmissions, 'No submissions yet', 'Assignment submissions from your students will appear here.')}
        </Card>
      </div>

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">Published Exams</h2>
          <Link to="/teacher/exams" className="text-sm font-medium text-indigo-600">
            Manage exams
          </Link>
        </div>
        {renderList(upcomingExams, 'No published exams', 'Create and publish an exam to see it listed here.')}
      </Card>
    </div>
  )
}
