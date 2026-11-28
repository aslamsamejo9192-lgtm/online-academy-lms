import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { collection, getDocs } from 'firebase/firestore'
import { BookOpen, CreditCard, GraduationCap, Users } from 'lucide-react'
import { db } from '../../lib/firebase'
import { Card, EmptyState, Skeleton, StatCard } from '../../components/ui'

interface RecentEnrollment {
  id: string
  title: string
  meta: string
}

function fmtDate(v: unknown): string {
  if (!v) return ''
  const d =
    typeof v === 'object' && v !== null && 'toDate' in v && typeof (v as { toDate: () => Date }).toDate === 'function'
      ? (v as { toDate: () => Date }).toDate()
      : new Date(v as string | number)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString()
}

export default function AdminOverview() {
  const [loading, setLoading] = useState(true)
  const [studentCount, setStudentCount] = useState(0)
  const [instructorCount, setInstructorCount] = useState(0)
  const [courseCount, setCourseCount] = useState(0)
  const [enrollmentCount, setEnrollmentCount] = useState(0)
  const [revenue, setRevenue] = useState(0)
  const [pendingPayments, setPendingPayments] = useState(0)
  const [recentEnrollments, setRecentEnrollments] = useState<RecentEnrollment[]>([])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const [usersSnap, coursesSnap, enrollSnap, paymentsSnap] = await Promise.all([
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'courses')),
          getDocs(collection(db, 'enrollments')),
          getDocs(collection(db, 'payments')),
        ])
        const users = usersSnap.docs.map((d) => d.data() as { role?: string })
        const payments = paymentsSnap.docs.map((d) => d.data() as { amount?: number; status?: string })
        const enrollments: Array<Record<string, unknown> & { id: string }> =
          enrollSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }))
        enrollments.sort((a, b) => {
          const ta = a.createdAt as { toMillis?: () => number } | undefined
          const tb = b.createdAt as { toMillis?: () => number } | undefined
          return (tb?.toMillis?.() ?? 0) - (ta?.toMillis?.() ?? 0)
        })
        if (cancelled) return
        setStudentCount(users.filter((u) => u.role === 'student').length)
        setInstructorCount(users.filter((u) => u.role === 'instructor').length)
        setCourseCount(coursesSnap.size)
        setEnrollmentCount(enrollSnap.size)
        setRevenue(
          payments.filter((p) => p.status === 'verified').reduce((sum, p) => sum + Number(p.amount ?? 0), 0),
        )
        setPendingPayments(payments.filter((p) => p.status === 'pending').length)
        setRecentEnrollments(
          enrollments.slice(0, 5).map((e) => ({
            id: e.id,
            title: String(e.courseTitle ?? e.courseId ?? 'Course'),
            meta: fmtDate(e.createdAt) || 'Enrolled',
          })),
        )
      } catch {
        // Keep zeros / empty lists on error; never invent numbers.
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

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

  const renderRecent = (): ReactNode =>
    recentEnrollments.length === 0 ? (
      <EmptyState title="No enrollments yet" description="Enrollments will appear here once students join a course." />
    ) : (
      <ul className="divide-y">
        {recentEnrollments.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-3 py-3">
            <p className="truncate text-sm font-medium text-gray-900">{e.title}</p>
            <p className="shrink-0 text-xs text-gray-500">{e.meta}</p>
          </li>
        ))}
      </ul>
    )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin Overview</h1>
        <p className="text-sm text-gray-500">Live academy analytics — real counts only.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title="Total Students" value={studentCount} icon={<Users className="h-5 w-5" />} />
        <StatCard title="Total Instructors" value={instructorCount} icon={<GraduationCap className="h-5 w-5" />} />
        <StatCard title="Total Courses" value={courseCount} icon={<BookOpen className="h-5 w-5" />} />
        <StatCard title="Total Enrollments" value={enrollmentCount} icon={<Users className="h-5 w-5" />} />
        <StatCard title="Revenue (verified)" value={`Rs ${revenue.toLocaleString()}`} icon={<CreditCard className="h-5 w-5" />} />
        <StatCard title="Pending Payments" value={pendingPayments} icon={<CreditCard className="h-5 w-5" />} />
      </div>

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">Recent Enrollments</h2>
          <Link to="/admin/students" className="text-sm font-medium text-indigo-600">
            Manage students
          </Link>
        </div>
        {renderRecent()}
      </Card>
    </div>
  )
}
