import { useEffect, useState } from 'react'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { useAuth } from '../../lib/auth'
import { db } from '../../lib/firebase'
import { Card, EmptyState, Input, Skeleton } from '../../components/ui'

interface Course {
  id: string
  title: string
}

interface StudentRow {
  uid: string
  name: string
  email: string
  courses: { courseId: string; courseTitle: string; progress: number }[]
}

export default function TeacherStudents() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [students, setStudents] = useState<StudentRow[]>([])
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!user) return
    let cancelled = false
    const load = async () => {
      try {
        const courseSnap = await getDocs(query(collection(db, 'courses'), where('instructorId', '==', user.uid)))
        const myCourses: Course[] = courseSnap.docs.map((d) => ({ id: d.id, ...(d.data() as { title: string }) }))
        const courseIds = new Set(myCourses.map((c) => c.id))
        const courseById = new Map(myCourses.map((c) => [c.id, c.title]))

        const enrollSnap = await getDocs(collection(db, 'enrollments'))
        const myEnrollments: Array<Record<string, unknown> & { id: string }> = enrollSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as Record<string, unknown> & { id: string })
          .filter((e) => courseIds.has(String(e.courseId)))

        const studentIds = [...new Set(myEnrollments.map((e) => String(e.studentId)))]
        const usersById = new Map<string, { name: string; email: string }>()
        await Promise.all(
          studentIds.map(async (uid) => {
            const snap = await getDocs(query(collection(db, 'users'), where('uid', '==', uid)))
            const docSnap = snap.docs[0]
            if (docSnap) {
              const data = docSnap.data() as { name?: string; email?: string }
              usersById.set(uid, { name: data.name ?? 'Student', email: data.email ?? '' })
            }
          }),
        )

        const rows: StudentRow[] = studentIds.map((uid) => {
          const info = usersById.get(uid) ?? { name: 'Student', email: '' }
          const courses = myEnrollments
            .filter((e) => String(e.studentId) === uid)
            .map((e) => {
              const courseId = String(e.courseId)
              // Progress lives on the enrollment doc (updated as the
              // student completes lessons).
              const progress = Number((e as { progress?: number }).progress ?? 0)
              return { courseId, courseTitle: courseById.get(courseId) ?? 'Course', progress }
            })
          return { uid, name: info.name, email: info.email, courses }
        })
        rows.sort((a, b) => a.name.localeCompare(b.name))
        if (!cancelled) setStudents(rows)
      } catch {
        // Keep the empty state on error; never invent students.
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  const filtered = students.filter((s) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)
  })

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
        <h1 className="text-2xl font-bold text-gray-900">My Students</h1>
        <p className="text-sm text-gray-500">{students.length} student{students.length === 1 ? '' : 's'} enrolled in your courses.</p>
      </div>

      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email…" />

      {filtered.length === 0 ? (
        <EmptyState
          title={students.length === 0 ? 'No students yet' : 'No matching students'}
          description={
            students.length === 0
              ? 'Students will appear here once they enroll in your courses.'
              : 'Try a different search.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => (
            <Card key={s.uid}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">{s.name}</h2>
                  <p className="truncate text-sm text-gray-500">{s.email}</p>
                </div>
                <span className="text-xs text-gray-500">
                  {s.courses.length} course{s.courses.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="mt-3 space-y-3">
                {s.courses.map((c) => (
                  <div key={c.courseId}>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-700">{c.courseTitle}</span>
                      <span className="font-medium text-gray-900">{c.progress}%</span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                      <div className="h-full rounded-full bg-indigo-600" style={{ width: `${c.progress}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
