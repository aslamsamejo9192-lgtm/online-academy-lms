import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react'
import { db, isFirebaseConfigured } from '../lib/firebase'
import { useAuth } from '../lib/auth'
import { Badge, Button, Card, EmptyState, Skeleton, Spinner } from '../components/ui'
import PublicLayout from '../components/PublicLayout'

interface Course {
  id: string
  title: string
  description?: string
  thumbnailUrl?: string
  instructorId?: string
  instructorName?: string
  categoryName?: string
  level?: string
  durationHours?: number
  price?: number
  isFree?: boolean
  isPublished?: boolean
  objectives?: string[]
}

interface Lesson {
  id: string
  courseId: string
  section: string
  title: string
  type: 'video' | 'pdf' | 'text'
  durationMinutes?: number
  order: number
  isFreePreview?: boolean
}

interface Instructor {
  id: string
  name: string
  bio?: string
  expertise?: string[]
  photoURL?: string
}

function formatPrice(course: Course): string {
  if (course.isFree || !course.price) return 'Free'
  return `Rs ${course.price.toLocaleString()}`
}

function lessonIcon(type: Lesson['type']) {
  if (type === 'video') return <PlayCircle className="h-5 w-5 shrink-0 text-violet-600" />
  if (type === 'pdf') return <FileText className="h-5 w-5 shrink-0 text-red-500" />
  return <BookOpen className="h-5 w-5 shrink-0 text-blue-600" />
}

export default function CourseDetails() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [course, setCourse] = useState<Course | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [instructor, setInstructor] = useState<Instructor | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [alreadyEnrolled, setAlreadyEnrolled] = useState(false)
  const [enrolling, setEnrolling] = useState(false)
  const [enrollError, setEnrollError] = useState('')
  const [enrolledFree, setEnrolledFree] = useState(false)
  const [paidPending, setPaidPending] = useState(false)

  useEffect(() => {
    async function load() {
      if (!id || !isFirebaseConfigured) {
        setNotFound(true)
        setLoading(false)
        return
      }
      try {
        const courseSnap = await getDoc(doc(db, 'courses', id))
        if (!courseSnap.exists()) {
          setNotFound(true)
          return
        }
        const data = { id: courseSnap.id, ...(courseSnap.data() as Omit<Course, 'id'>) }
        setCourse(data)

        const lessonSnap = await getDocs(
          query(collection(db, 'lessons'), where('courseId', '==', id)),
        )
        const loadedLessons = lessonSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Lesson, 'id'>) }))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        setLessons(loadedLessons)

        if (data.instructorId) {
          const instructorSnap = await getDoc(doc(db, 'instructors', data.instructorId))
          if (instructorSnap.exists()) {
            setInstructor({
              id: instructorSnap.id,
              ...(instructorSnap.data() as Omit<Instructor, 'id'>),
            })
          }
        }

        if (user) {
          const enrollmentSnap = await getDocs(
            query(
              collection(db, 'enrollments'),
              where('studentId', '==', user.uid),
              where('courseId', '==', id),
            ),
          )
          setAlreadyEnrolled(!enrollmentSnap.empty)
        }
      } catch {
        setNotFound(true)
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [id, user])

  const sections = useMemo(() => {
    const grouped = new Map<string, Lesson[]>()
    lessons.forEach((lesson) => {
      const key = lesson.section || 'Course content'
      const list = grouped.get(key) ?? []
      list.push(lesson)
      grouped.set(key, list)
    })
    return Array.from(grouped.entries())
  }, [lessons])

  const totalMinutes = lessons.reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0)
  const isFree = course?.isFree || !course?.price

  async function handleEnroll() {
    if (!course || !id) return
    if (!user) {
      navigate('/login', { state: { from: `/courses/${id}` } })
      return
    }
    setEnrolling(true)
    setEnrollError('')
    try {
      if (isFree) {
        // Enrollment docs use the composite id "{uid}_{courseId}" — the
        // Firestore rules check enrollment with exists() on that id.
        await setDoc(doc(db, 'enrollments', `${user.uid}_${id}`), {
          studentId: user.uid,
          courseId: id,
          enrolledAt: serverTimestamp(),
          progress: 0,
          completedLessonIds: [],
          status: 'active',
          paymentStatus: 'free',
        })
        await addDoc(collection(db, 'notifications'), {
          userId: user.uid,
          title: 'Enrollment confirmed',
          body: `You are now enrolled in "${course.title}".`,
          type: 'enrollment',
          isRead: false,
          createdAt: serverTimestamp(),
        })
        setAlreadyEnrolled(true)
        setEnrolledFree(true)
      } else {
        await setDoc(doc(db, 'enrollments', `${user.uid}_${id}`), {
          studentId: user.uid,
          courseId: id,
          enrolledAt: serverTimestamp(),
          progress: 0,
          completedLessonIds: [],
          status: 'active',
          paymentStatus: 'pending',
          amountPaid: course.price,
        })
        // A payment record for the admin to verify (manual approval —
        // no payment provider is wired, so nothing is charged here).
        await addDoc(collection(db, 'payments'), {
          studentId: user.uid,
          courseId: id,
          amount: course.price,
          method: 'manual',
          status: 'pending',
          createdAt: serverTimestamp(),
        })
        await addDoc(collection(db, 'notifications'), {
          userId: user.uid,
          title: 'Enrollment pending payment',
          body: `Your enrollment in "${course.title}" is recorded and waiting for payment verification by an admin.`,
          type: 'enrollment',
          isRead: false,
          createdAt: serverTimestamp(),
        })
        setPaidPending(true)
      }
    } catch {
      setEnrollError('Enrollment could not be completed. Please try again.')
    } finally {
      setEnrolling(false)
    }
  }

  if (loading) {
    return (
      <PublicLayout>
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="mt-4 h-56 w-full" />
          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Skeleton className="h-96 lg:col-span-2" />
            <Skeleton className="h-64" />
          </div>
        </div>
      </PublicLayout>
    )
  }

  if (notFound || !course) {
    return (
      <PublicLayout>
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <EmptyState
            title="Course not found"
            description="This course does not exist or is no longer published."
          />
          <div className="mt-6 text-center">
            <Link to="/courses" className="text-sm font-semibold text-violet-700 hover:underline">
              Browse all courses
            </Link>
          </div>
        </div>
      </PublicLayout>
    )
  }

  return (
    <PublicLayout>
      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <Link to="/courses" className="text-sm font-semibold text-violet-700 hover:underline">
            &larr; All courses
          </Link>
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2">
              {course.thumbnailUrl ? (
                <img
                  src={course.thumbnailUrl}
                  alt={course.title}
                  className="h-64 w-full rounded-2xl object-cover sm:h-80"
                />
              ) : (
                <div className="flex h-64 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-500 sm:h-80">
                  <BookOpen className="h-16 w-16 text-white/80" />
                </div>
              )}

              <div className="mt-6 flex flex-wrap gap-2">
                <Badge>{course.categoryName ?? 'General'}</Badge>
                <Badge>{course.level ?? 'Beginner'}</Badge>
                <Badge>{isFree ? 'Free' : formatPrice(course)}</Badge>
              </div>
              <h1 className="mt-4 text-3xl font-bold text-slate-900 sm:text-4xl">{course.title}</h1>
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="h-4 w-4" />
                  {instructor?.name ?? course.instructorName ?? 'Instructor'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4" />
                  {course.durationHours
                    ? `${course.durationHours} hours`
                    : totalMinutes > 0
                      ? `${totalMinutes} minutes of lessons`
                      : 'Self-paced'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4" />
                  {lessons.length} lesson{lessons.length === 1 ? '' : 's'}
                </span>
              </p>

              {course.description && (
                <div className="mt-8">
                  <h2 className="text-xl font-bold text-slate-900">About this course</h2>
                  <p className="mt-3 whitespace-pre-line leading-relaxed text-slate-700">
                    {course.description}
                  </p>
                </div>
              )}

              {course.objectives && course.objectives.length > 0 && (
                <div className="mt-8">
                  <h2 className="text-xl font-bold text-slate-900">What you will learn</h2>
                  <ul className="mt-4 space-y-2">
                    {course.objectives.map((objective) => (
                      <li key={objective} className="flex items-start gap-2 text-slate-700">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
                        {objective}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-10">
                <h2 className="text-xl font-bold text-slate-900">Curriculum</h2>
                {sections.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-600">
                    Lessons for this course have not been published yet.
                  </p>
                ) : (
                  <div className="mt-4 space-y-6">
                    {sections.map(([section, sectionLessons]) => (
                      <Card key={section} className="overflow-hidden">
                        <div className="border-b border-slate-100 bg-slate-50 px-5 py-3">
                          <h3 className="font-semibold text-slate-900">{section}</h3>
                          <p className="text-xs text-slate-500">
                            {sectionLessons.length} lesson{sectionLessons.length === 1 ? '' : 's'}
                          </p>
                        </div>
                        <ul className="divide-y divide-slate-100">
                          {sectionLessons.map((lesson) => (
                            <li key={lesson.id} className="flex items-center justify-between gap-3 px-5 py-3">
                              <span className="flex min-w-0 items-center gap-3">
                                {lessonIcon(lesson.type)}
                                <span className="truncate text-sm text-slate-800">{lesson.title}</span>
                              </span>
                              <span className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
                                {lesson.isFreePreview && <Badge>Free preview</Badge>}
                                {lesson.durationMinutes ? `${lesson.durationMinutes} min` : lesson.type}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-1">
              <Card className="sticky top-24 p-6">
                <p className="text-3xl font-bold text-slate-900">{formatPrice(course)}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {isFree ? 'Free forever. No payment needed.' : 'One-time payment for this course.'}
                </p>

                {enrolledFree && (
                  <p className="mt-4 flex items-start gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    You are enrolled in this course.
                  </p>
                )}
                {paidPending && (
                  <div className="mt-4 rounded-lg bg-amber-50 px-3 py-3 text-sm text-amber-900">
                    <p className="flex items-start gap-2 font-semibold">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      Enrollment recorded — payment pending
                    </p>
                    <p className="mt-2">
                      Your enrollment has been saved with payment status &ldquo;pending&rdquo;.
                      There is no online checkout yet: an admin will contact you with the
                      payment details and will verify your payment manually. Please do not
                      send any payment until the admin contacts you.
                    </p>
                  </div>
                )}
                {enrollError && (
                  <p className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    {enrollError}
                  </p>
                )}

                {alreadyEnrolled && !enrolledFree && !paidPending ? (
                  <Link
                    to="/dashboard"
                    className="mt-5 block rounded-lg bg-violet-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-violet-700"
                  >
                    Go to my dashboard
                  </Link>
                ) : !paidPending ? (
                  <Button
                    onClick={handleEnroll}
                    disabled={enrolling || alreadyEnrolled}
                    className="mt-5 w-full justify-center py-3"
                  >
                    {enrolling ? (
                      <>
                        <Spinner />
                        Enrolling…
                      </>
                    ) : isFree ? (
                      'Enroll for free'
                    ) : (
                      `Enroll — ${formatPrice(course)}`
                    )}
                  </Button>
                ) : null}

                {!user && (
                  <p className="mt-3 text-center text-xs text-slate-500">
                    You need to{' '}
                    <Link to="/login" className="font-semibold text-violet-700 hover:underline">
                      log in
                    </Link>{' '}
                    to enroll. New here?{' '}
                    <Link to="/register" className="font-semibold text-violet-700 hover:underline">
                      Create an account
                    </Link>
                    .
                  </p>
                )}
                {!isFree && (
                  <p className="mt-4 flex items-start gap-2 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-600" />
                    Paid enrollments are verified manually by an admin. No payment gateway
                    is connected yet, so no payment is taken on this page.
                  </p>
                )}
              </Card>

              <Card className="mt-6 p-6">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Instructor
                </h3>
                <div className="mt-4 flex items-center gap-3">
                  {instructor?.photoURL ? (
                    <img
                      src={instructor.photoURL}
                      alt={instructor.name}
                      className="h-14 w-14 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-violet-100 text-xl font-bold text-violet-700">
                      {(instructor?.name ?? course.instructorName ?? 'T').trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      {instructor?.name ?? course.instructorName ?? 'Instructor'}
                    </p>
                    {instructor?.expertise && instructor.expertise.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {instructor.expertise.slice(0, 3).map((skill) => (
                          <Badge key={skill}>{skill}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                {instructor?.bio && (
                  <p className="mt-3 line-clamp-4 text-sm text-slate-600">{instructor.bio}</p>
                )}
                <Link
                  to="/teachers"
                  className="mt-4 inline-block text-sm font-semibold text-violet-700 hover:underline"
                >
                  View all teachers
                </Link>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  )
}
