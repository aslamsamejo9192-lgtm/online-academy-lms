import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, getDocs, limit, query, where } from 'firebase/firestore'
import {
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  GraduationCap,
  Sparkles,
  Users,
} from 'lucide-react'
import { db, isFirebaseConfigured } from '../lib/firebase'
import { BRAND } from '../config/brand'
import { Badge, Card, EmptyState, Skeleton, StatCard } from '../components/ui'
import PublicLayout from '../components/PublicLayout'

interface Course {
  id: string
  title: string
  description?: string
  thumbnailUrl?: string
  instructorName?: string
  categoryName?: string
  level?: string
  durationHours?: number
  price?: number
  isFree?: boolean
  isPublished?: boolean
}

interface Instructor {
  id: string
  name: string
  bio?: string
  expertise?: string[]
  photoURL?: string
}

interface Stats {
  students: number
  courses: number
  enrollments: number
  certificates: number
}

function formatPrice(course: Course): string {
  if (course.isFree || !course.price) return 'Free'
  return `Rs ${course.price.toLocaleString()}`
}

function CourseCard({ course }: { course: Course }) {
  return (
    <Card className="flex flex-col overflow-hidden">
      {course.thumbnailUrl ? (
        <img src={course.thumbnailUrl} alt={course.title} className="h-44 w-full object-cover" />
      ) : (
        <div className="flex h-44 items-center justify-center bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-500">
          <BookOpen className="h-12 w-12 text-white/80" />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex flex-wrap gap-2">
          <Badge>{course.categoryName ?? 'General'}</Badge>
          <Badge>{course.level ?? 'Beginner'}</Badge>
        </div>
        <h3 className="text-lg font-semibold leading-snug text-slate-900">{course.title}</h3>
        {course.description && (
          <p className="line-clamp-2 text-sm text-slate-600">{course.description}</p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-sm">
          <span className="flex min-w-0 items-center gap-1.5 text-slate-600">
            <GraduationCap className="h-4 w-4 shrink-0" />
            <span className="truncate">{course.instructorName ?? 'Instructor'}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-slate-600">
            <Clock className="h-4 w-4" />
            {course.durationHours ? `${course.durationHours} hrs` : 'Self-paced'}
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="text-base font-bold text-violet-700">{formatPrice(course)}</span>
          <Link to={`/courses/${course.id}`} className="text-sm font-semibold text-violet-700 hover:underline">
            View course
          </Link>
        </div>
      </div>
    </Card>
  )
}

function InstructorCard({ instructor }: { instructor: Instructor }) {
  const initial = instructor.name.trim().charAt(0).toUpperCase() || 'T'
  return (
    <Card className="flex flex-col items-center gap-3 p-6 text-center">
      {instructor.photoURL ? (
        <img
          src={instructor.photoURL}
          alt={instructor.name}
          className="h-20 w-20 rounded-full object-cover"
        />
      ) : (
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-violet-100 text-2xl font-bold text-violet-700">
          {initial}
        </span>
      )}
      <div>
        <h3 className="text-lg font-semibold text-slate-900">{instructor.name}</h3>
        {instructor.bio && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{instructor.bio}</p>}
      </div>
      {instructor.expertise && instructor.expertise.length > 0 && (
        <div className="flex flex-wrap justify-center gap-1.5">
          {instructor.expertise.slice(0, 3).map((skill) => (
            <Badge key={skill}>{skill}</Badge>
          ))}
        </div>
      )}
      <Link to="/teachers" className="text-sm font-semibold text-violet-700 hover:underline">
        View profile
      </Link>
    </Card>
  )
}

export default function Home() {
  const [courses, setCourses] = useState<Course[]>([])
  const [instructors, setInstructors] = useState<Instructor[]>([])
  const [stats, setStats] = useState<Stats>({ students: 0, courses: 0, enrollments: 0, certificates: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      if (!isFirebaseConfigured) {
        setLoading(false)
        return
      }
      try {
        const [courseSnap, instructorSnap, enrollmentSnap, certificateSnap, allCoursesSnap] = await Promise.all([
          getDocs(query(collection(db, 'courses'), where('isPublished', '==', true), limit(6))),
          getDocs(query(collection(db, 'instructors'), limit(4))),
          getDocs(collection(db, 'enrollments')),
          getDocs(collection(db, 'certificates')),
          getDocs(collection(db, 'courses')),
        ])
        setCourses(
          courseSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Course, 'id'>) })),
        )
        setInstructors(
          instructorSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Instructor, 'id'>) })),
        )
        const studentIds = new Set<string>()
        enrollmentSnap.docs.forEach((d) => {
          const data = d.data() as { studentId?: string }
          if (data.studentId) studentIds.add(data.studentId)
        })
        setStats({
          students: studentIds.size,
          courses: allCoursesSnap.size,
          enrollments: enrollmentSnap.size,
          certificates: certificateSnap.size,
        })
      } catch {
        // Keep honest empty states / zero counts rather than showing invented data.
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-500 text-white">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
              <Sparkles className="h-3.5 w-3.5" />
              Learn online, at your own pace
            </p>
            <h1 className="mt-5 text-4xl font-bold leading-tight sm:text-5xl">
              Learn practical skills with {BRAND.name}
            </h1>
            <p className="mt-4 text-lg text-white/90">
              Real courses taught by real instructors. Study anywhere, track your
              progress lesson by lesson, and earn a certificate when you finish.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/courses"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-violet-700 hover:bg-violet-50"
              >
                Browse courses
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/60 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                Create a free account
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Intro */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">Why learn with us?</h2>
          <p className="mt-3 text-slate-600">
            {BRAND.name} keeps learning simple: clear lessons, honest pricing, and
            instructors you can actually reach.
          </p>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Card className="p-6">
            <GraduationCap className="h-8 w-8 text-violet-600" />
            <h3 className="mt-4 text-lg font-semibold text-slate-900">Real instructors</h3>
            <p className="mt-2 text-sm text-slate-600">
              Courses are created and taught by instructors with real subject expertise,
              not pre-recorded generic content.
            </p>
          </Card>
          <Card className="p-6">
            <BookOpen className="h-8 w-8 text-blue-600" />
            <h3 className="mt-4 text-lg font-semibold text-slate-900">Learn at your pace</h3>
            <p className="mt-2 text-sm text-slate-600">
              Video, PDF and text lessons are organised into sections, so you can pick
              up exactly where you left off.
            </p>
          </Card>
          <Card className="p-6">
            <Award className="h-8 w-8 text-cyan-600" />
            <h3 className="mt-4 text-lg font-semibold text-slate-900">Certificates on completion</h3>
            <p className="mt-2 text-sm text-slate-600">
              Finish a course and receive a certificate recognising the work you put in.
            </p>
          </Card>
        </div>
      </section>

      {/* Featured courses */}
      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">Featured courses</h2>
              <p className="mt-2 text-slate-600">Published courses from our instructors.</p>
            </div>
            <Link to="/courses" className="inline-flex items-center gap-1 text-sm font-semibold text-violet-700 hover:underline">
              View all courses
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {loading ? (
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-80 w-full" />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <div className="mt-8">
              <EmptyState
                title="No courses published yet"
                description="Our instructors are preparing courses. Please check back soon."
              />
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Popular instructors */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">Popular instructors</h2>
        <p className="mt-2 text-slate-600">Meet the people teaching on the academy.</p>
        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-64 w-full" />
            ))}
          </div>
        ) : instructors.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title="No instructors yet"
              description="Instructor profiles will appear here once instructors join the academy."
            />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {instructors.map((instructor) => (
              <InstructorCard key={instructor.id} instructor={instructor} />
            ))}
          </div>
        )}
      </section>

      {/* Student achievements — live counts from Firestore */}
      <section className="bg-slate-900 text-white">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold sm:text-3xl">Our progress so far</h2>
          <p className="mt-2 text-slate-300">
            Live counts from the academy — these numbers come straight from our records.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard title="Students" value={String(stats.students)} />
            <StatCard title="Courses" value={String(stats.courses)} />
            <StatCard title="Enrollments" value={String(stats.enrollments)} />
            <StatCard title="Certificates issued" value={String(stats.certificates)} />
          </div>
          <p className="mt-6 flex items-center gap-2 text-xs text-slate-400">
            <Users className="h-4 w-4" />
            Student count is the number of distinct students enrolled in at least one course.
          </p>
        </div>
      </section>

      {/* Testimonials — only real data; there is no testimonials collection */}
      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">What our students say</h2>
        <div className="mt-8">
          <EmptyState
            title="No student stories yet"
            description="Student stories will appear here once students share them."
          />
        </div>
      </section>

      {/* Call to action */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-500 px-6 py-12 text-center text-white sm:px-12">
          <h2 className="text-2xl font-bold sm:text-3xl">Ready to start learning?</h2>
          <p className="mx-auto mt-3 max-w-xl text-white/90">
            Create a free account, browse the courses, and enroll in your first course
            today — many courses are free.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-violet-700 hover:bg-violet-50"
            >
              Get started free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/courses"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/60 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10"
            >
              Browse courses
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  )
}
