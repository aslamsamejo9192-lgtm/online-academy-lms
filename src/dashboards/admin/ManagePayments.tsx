import { useEffect, useState } from 'react'
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { useAuth } from '../../lib/auth'
import { db } from '../../lib/firebase'
import { Badge, Button, Card, EmptyState, Select, Skeleton } from '../../components/ui'

type PaymentStatus = 'pending' | 'verified' | 'rejected'

interface Payment {
  id: string
  studentId: string
  courseId: string
  amount: number
  method?: string
  status: PaymentStatus
  reference?: string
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

const STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'Pending',
  verified: 'Verified',
  rejected: 'Rejected',
}

export default function ManagePayments() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [payments, setPayments] = useState<Payment[]>([])
  const [filter, setFilter] = useState<'all' | PaymentStatus>('all')
  const [studentNames, setStudentNames] = useState<Map<string, string>>(new Map())
  const [courseNames, setCourseNames] = useState<Map<string, string>>(new Map())
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const load = async () => {
    const [paymentsSnap, usersSnap, coursesSnap] = await Promise.all([
      getDocs(collection(db, 'payments')),
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'courses')),
    ])
    const students = new Map<string, string>()
    usersSnap.docs.forEach((d) => students.set(d.id, String((d.data() as { name?: string }).name ?? '')))
    setStudentNames(students)
    const courses = new Map<string, string>()
    coursesSnap.docs.forEach((d) => courses.set(d.id, String((d.data() as { title?: string }).title ?? '')))
    setCourseNames(courses)
    const rows = paymentsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Payment, 'id'>) }))
    rows.sort((a, b) => {
      const ta = a.createdAt as { toMillis?: () => number } | undefined
      const tb = b.createdAt as { toMillis?: () => number } | undefined
      return (tb?.toMillis?.() ?? 0) - (ta?.toMillis?.() ?? 0)
    })
    setPayments(rows)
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

  const notifyStudent = async (studentId: string, title: string, body: string) => {
    await addDoc(collection(db, 'notifications'), {
      userId: studentId,
      title,
      body,
      type: 'payment',
      isRead: false,
      createdAt: serverTimestamp(),
    })
  }

  const verifyPayment = async (payment: Payment) => {
    if (!user) return
    setBusyId(payment.id)
    setError('')
    try {
      await updateDoc(doc(db, 'payments', payment.id), {
        status: 'verified',
        verifiedBy: user.uid,
        verifiedAt: serverTimestamp(),
      })
      const enrollSnap = await getDocs(
        query(
          collection(db, 'enrollments'),
          where('studentId', '==', payment.studentId),
          where('courseId', '==', payment.courseId),
        ),
      )
      await Promise.all(
        enrollSnap.docs.map((d) => updateDoc(doc(db, 'enrollments', d.id), { paymentStatus: 'verified' })),
      )
      await notifyStudent(
        payment.studentId,
        'Payment verified',
        `Your payment of Rs ${Number(payment.amount).toLocaleString()} for ${courseNames.get(payment.courseId) ?? 'your course'} has been verified.`,
      )
      setPayments((prev) => prev.map((p) => (p.id === payment.id ? { ...p, status: 'verified' as PaymentStatus } : p)))
    } catch {
      setError('Could not verify this payment. Please try again.')
    } finally {
      setBusyId(null)
    }
  }

  const rejectPayment = async (payment: Payment) => {
    setBusyId(payment.id)
    setError('')
    try {
      await updateDoc(doc(db, 'payments', payment.id), { status: 'rejected' })
      await notifyStudent(
        payment.studentId,
        'Payment rejected',
        `Your payment of Rs ${Number(payment.amount).toLocaleString()} for ${courseNames.get(payment.courseId) ?? 'your course'} was rejected. Please contact the academy.`,
      )
      setPayments((prev) => prev.map((p) => (p.id === payment.id ? { ...p, status: 'rejected' as PaymentStatus } : p)))
    } catch {
      setError('Could not reject this payment. Please try again.')
    } finally {
      setBusyId(null)
    }
  }

  const filtered = payments.filter((p) => filter === 'all' || p.status === filter)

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
          <h1 className="text-2xl font-bold text-gray-900">Payments</h1>
          <p className="text-sm text-gray-500">
            {payments.filter((p) => p.status === 'pending').length} pending · {payments.length} total. Payments are
            only verified by an admin action here.
          </p>
        </div>
        <div className="w-full sm:w-48">
          <Select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </Select>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {filtered.length === 0 ? (
        <EmptyState
          title={payments.length === 0 ? 'No payments yet' : 'No payments with this status'}
          description={payments.length === 0 ? 'Student payments will appear here for review.' : 'Try a different filter.'}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <Card key={p.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">
                    Rs {Number(p.amount).toLocaleString()}
                  </h2>
                  <p className="text-sm text-gray-600">
                    {studentNames.get(p.studentId) ?? 'Student'} · {courseNames.get(p.courseId) ?? 'Course'}
                  </p>
                  <p className="text-xs text-gray-500">
                    {p.method ? `${p.method} · ` : ''}
                    {fmtDate(p.createdAt) || ''}
                    {p.reference ? ` · Ref: ${p.reference}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <Badge>{STATUS_LABELS[p.status]}</Badge>
                  {p.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button onClick={() => void verifyPayment(p)} disabled={busyId === p.id}>
                        Verify
                      </Button>
                      <Button variant="outline" onClick={() => void rejectPayment(p)} disabled={busyId === p.id}>
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
