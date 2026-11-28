import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { BookOpen, GraduationCap } from 'lucide-react'
import { db, isFirebaseConfigured } from '../lib/firebase'
import { Badge, Card, EmptyState, Skeleton } from '../components/ui'
import PublicLayout from '../components/PublicLayout'

interface Instructor {
  id: string
  name: string
  bio?: string
  expertise?: string[]
  photoURL?: string
}

export default function Teachers() {
  const [instructors, setInstructors] = useState<Instructor[]>([])
  const [courseCounts, setCourseCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      if (!isFirebaseConfigured) {
        setLoading(false)
        return
      }
      try {
        const [instructorSnap, courseSnap] = await Promise.all([
          getDocs(collection(db, 'instructors')),
          getDocs(query(collection(db, 'courses'), where('isPublished', '==', true))),
        ])
        setInstructors(
          instructorSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Instructor, 'id'>) })),
        )
        const counts: Record<string, number> = {}
        courseSnap.docs.forEach((d) => {
          const data = d.data() as { instructorId?: string }
          if (data.instructorId) counts[data.instructorId] = (counts[data.instructorId] ?? 0) + 1
        })
        setCourseCounts(counts)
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
      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Our teachers</h1>
          <p className="mt-3 max-w-2xl text-slate-600">
            The instructors teaching on the academy. Every profile here is a real
            registered instructor — no placeholder teachers.
          </p>

          {loading ? (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-72 w-full" />
              ))}
            </div>
          ) : instructors.length === 0 ? (
            <div className="mt-10">
              <EmptyState
                title="No teachers yet"
                description="Instructor profiles will appear here once instructors join the academy."
              />
            </div>
          ) : (
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {instructors.map((instructor) => {
                const initial = instructor.name.trim().charAt(0).toUpperCase() || 'T'
                const count = courseCounts[instructor.id] ?? 0
                return (
                  <Card key={instructor.id} className="flex flex-col gap-4 p-6">
                    <div className="flex items-center gap-4">
                      {instructor.photoURL ? (
                        <img
                          src={instructor.photoURL}
                          alt={instructor.name}
                          className="h-16 w-16 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-violet-100 text-2xl font-bold text-violet-700">
                          {initial}
                        </span>
                      )}
                      <div className="min-w-0">
                        <h2 className="truncate text-lg font-semibold text-slate-900">
                          {instructor.name}
                        </h2>
                        <p className="flex items-center gap-1.5 text-sm text-slate-600">
                          <BookOpen className="h-4 w-4 shrink-0" />
                          {count} published course{count === 1 ? '' : 's'}
                        </p>
                      </div>
                    </div>
                    {instructor.bio ? (
                      <p className="line-clamp-4 text-sm leading-relaxed text-slate-600">
                        {instructor.bio}
                      </p>
                    ) : (
                      <p className="text-sm italic text-slate-400">
                        This instructor has not added a bio yet.
                      </p>
                    )}
                    {instructor.expertise && instructor.expertise.length > 0 && (
                      <div className="mt-auto flex flex-wrap gap-1.5">
                        {instructor.expertise.map((skill) => (
                          <Badge key={skill}>{skill}</Badge>
                        ))}
                      </div>
                    )}
                    <Link
                      to={`/courses?instructor=${encodeURIComponent(instructor.id)}`}
                      className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:underline"
                    >
                      <GraduationCap className="h-4 w-4" />
                      View courses
                    </Link>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  )
}
