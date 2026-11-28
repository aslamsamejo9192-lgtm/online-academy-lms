import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, getDocs } from 'firebase/firestore'
import {
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Heart,
  Lightbulb,
  Search,
  Target,
  UserPlus,
} from 'lucide-react'
import { db, isFirebaseConfigured } from '../lib/firebase'
import { BRAND } from '../config/brand'
import { Badge, Card, EmptyState, Skeleton } from '../components/ui'
import PublicLayout from '../components/PublicLayout'

interface Instructor {
  id: string
  name: string
  bio?: string
  expertise?: string[]
  photoURL?: string
}

const VALUES = [
  {
    icon: BookOpen,
    title: 'Practical learning',
    text: 'Every course focuses on skills you can actually use, with lessons that build on each other step by step.',
  },
  {
    icon: Heart,
    title: 'Honest pricing',
    text: 'Free courses are free forever. Paid courses are priced per course by the instructor, with no hidden subscriptions.',
  },
  {
    icon: Target,
    title: 'Progress you can see',
    text: 'Your progress is tracked lesson by lesson, so you always know where you stand and what comes next.',
  },
  {
    icon: Lightbulb,
    title: 'Real instructors',
    text: 'Courses are taught by people with real subject expertise who care about their students finishing, not just enrolling.',
  },
]

const STEPS = [
  {
    icon: UserPlus,
    title: '1. Create a free account',
    text: 'Register with your name and email. It takes less than a minute, and your account is free.',
  },
  {
    icon: Search,
    title: '2. Find your course',
    text: 'Browse published courses by category and level, and read the full description and curriculum before you enroll.',
  },
  {
    icon: BookOpen,
    title: '3. Learn lesson by lesson',
    text: 'Work through video, PDF and text lessons in order. Your progress is saved as you complete each lesson.',
  },
  {
    icon: GraduationCap,
    title: '4. Finish and earn a certificate',
    text: 'Complete all the lessons to earn a certificate for the course.',
  },
]

export default function About() {
  const [instructors, setInstructors] = useState<Instructor[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      if (!isFirebaseConfigured) {
        setLoading(false)
        return
      }
      try {
        const snap = await getDocs(collection(db, 'instructors'))
        setInstructors(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Instructor, 'id'>) })),
        )
      } catch {
        // Honest empty state below.
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  return (
    <PublicLayout>
      <section className="bg-gradient-to-br from-violet-600 via-blue-600 to-cyan-500 text-white">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold sm:text-4xl">About {BRAND.name}</h1>
          <p className="mt-4 max-w-2xl text-lg text-white/90">
            An online learning academy built around a simple idea: good teaching,
            clear lessons, and honest pricing — available to anyone with an
            internet connection.
          </p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-slate-900">Our mission</h2>
            <p className="mt-3 leading-relaxed text-slate-600">
              To make practical, high-quality learning accessible to everyone. We
              believe a student should be able to find a course, understand exactly
              what it covers and what it costs, learn at their own pace, and finish
              with a skill they can use — without confusing pricing, fake promises,
              or barriers in the way.
            </p>
          </Card>
          <Card className="p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-slate-900">Our vision</h2>
            <p className="mt-3 leading-relaxed text-slate-600">
              A learning community where instructors teach what they genuinely know,
              students learn what they genuinely need, and every course — free or
              paid — is judged by whether students actually complete it and use
              what they learned. We grow one honest course at a time.
            </p>
          </Card>
        </div>

        <h2 className="mt-14 text-2xl font-bold text-slate-900 sm:text-3xl">What we value</h2>
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {VALUES.map((value) => (
            <Card key={value.title} className="p-6">
              <value.icon className="h-8 w-8 text-violet-600" />
              <h3 className="mt-4 text-lg font-semibold text-slate-900">{value.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{value.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">How it works</h2>
          <p className="mt-2 text-slate-600">Four steps from signing up to earning your certificate.</p>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <Card key={step.title} className="p-6">
                <step.icon className="h-8 w-8 text-blue-600" />
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{step.text}</p>
              </Card>
            ))}
          </div>
          <div className="mt-8">
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-700"
            >
              <BookOpen className="h-4 w-4" />
              Browse courses
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">Our instructors</h2>
        <p className="mt-2 flex items-start gap-2 text-slate-600">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
          Only real instructors registered on the academy are listed here — no
          placeholder profiles.
        </p>
        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-64 w-full" />
            ))}
          </div>
        ) : instructors.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title="No instructors listed yet"
              description="Instructor profiles will appear here once instructors join the academy."
            />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {instructors.map((instructor) => {
              const initial = instructor.name.trim().charAt(0).toUpperCase() || 'T'
              return (
                <Card key={instructor.id} className="flex flex-col items-center gap-3 p-6 text-center">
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
                    {instructor.bio && (
                      <p className="mt-1 line-clamp-3 text-sm text-slate-600">{instructor.bio}</p>
                    )}
                  </div>
                  {instructor.expertise && instructor.expertise.length > 0 && (
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {instructor.expertise.slice(0, 3).map((skill) => (
                        <Badge key={skill}>{skill}</Badge>
                      ))}
                    </div>
                  )}
                  <Link to="/teachers" className="text-sm font-semibold text-violet-700 hover:underline">
                    View all teachers
                  </Link>
                </Card>
              )
            })}
          </div>
        )}
      </section>
    </PublicLayout>
  )
}
