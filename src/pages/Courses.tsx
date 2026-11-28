import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { collection, getDocs, query, where } from 'firebase/firestore'
import type { Timestamp } from 'firebase/firestore'
import { BookOpen, Clock, GraduationCap, Search } from 'lucide-react'
import { db, isFirebaseConfigured } from '../lib/firebase'
import { Badge, Card, EmptyState, Input, Skeleton } from '../components/ui'
import PublicLayout from '../components/PublicLayout'

interface Course {
  id: string
  title: string
  description?: string
  thumbnailUrl?: string
  instructorId?: string
  instructorName?: string
  categoryName?: string
  level?: 'Beginner' | 'Intermediate' | 'Advanced' | string
  durationHours?: number
  price?: number
  isFree?: boolean
  isPublished?: boolean
  createdAt?: Timestamp
}

type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'title'

function formatPrice(course: Course): string {
  if (course.isFree || !course.price) return 'Free'
  return `Rs ${course.price.toLocaleString()}`
}

function createdMillis(course: Course): number {
  return course.createdAt?.toMillis() ?? 0
}

function effectivePrice(course: Course): number {
  return course.isFree ? 0 : (course.price ?? 0)
}

const LEVELS = ['All levels', 'Beginner', 'Intermediate', 'Advanced']

export default function Courses() {
  const [courses, setCourses] = useState<Course[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All categories')
  const [level, setLevel] = useState('All levels')
  const [sort, setSort] = useState<SortKey>('newest')
  const [searchParams, setSearchParams] = useSearchParams()
  const instructorFilter = searchParams.get('instructor') ?? ''

  useEffect(() => {
    async function load() {
      if (!isFirebaseConfigured) {
        setLoading(false)
        return
      }
      try {
        const [courseSnap, categorySnap] = await Promise.all([
          getDocs(query(collection(db, 'courses'), where('isPublished', '==', true))),
          getDocs(collection(db, 'categories')),
        ])
        const loaded = courseSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Course, 'id'>),
        }))
        setCourses(loaded)
        const fromCollection = categorySnap.docs
          .map((d) => (d.data() as { name?: string }).name)
          .filter((name): name is string => Boolean(name))
        const fromCourses = Array.from(
          new Set(loaded.map((c) => c.categoryName).filter((n): n is string => Boolean(n))),
        )
        setCategories(fromCollection.length > 0 ? fromCollection : fromCourses)
      } catch {
        // Honest empty state below.
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    const list = courses.filter((course) => {
      if (instructorFilter && course.instructorId !== instructorFilter) return false
      if (category !== 'All categories' && course.categoryName !== category) return false
      if (level !== 'All levels' && course.level !== level) return false
      if (!needle) return true
      return [course.title, course.description ?? '', course.instructorName ?? '', course.categoryName ?? '']
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
    const sorted = [...list]
    if (sort === 'newest') sorted.sort((a, b) => createdMillis(b) - createdMillis(a))
    if (sort === 'price-asc') sorted.sort((a, b) => effectivePrice(a) - effectivePrice(b))
    if (sort === 'price-desc') sorted.sort((a, b) => effectivePrice(b) - effectivePrice(a))
    if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title))
    return sorted
  }, [courses, search, category, level, sort, instructorFilter])

  const selectClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-200'

  return (
    <PublicLayout>
      <section className="bg-slate-50">
        <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">Browse courses</h1>
          <p className="mt-3 max-w-2xl text-slate-600">
            Every published course on the academy. Search by title or instructor,
            filter by category and level, and sort the way you like.
          </p>
          {instructorFilter && (
            <p className="mt-4">
              <button
                type="button"
                onClick={() => setSearchParams({})}
                className="rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-200"
              >
                Showing one instructor&apos;s courses — clear filter &times;
              </button>
            </p>
          )}

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search courses or instructors"
                aria-label="Search courses"
                className="pl-9"
              />
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className={selectClass}
            >
              <option>All categories</option>
              {categories.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              aria-label="Filter by level"
              className={selectClass}
            >
              {LEVELS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Sort courses"
              className={selectClass}
            >
              <option value="newest">Newest first</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>

          {loading ? (
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-80 w-full" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="mt-8">
              <EmptyState
                title={courses.length === 0 ? 'No courses published yet' : 'No courses match your filters'}
                description={
                  courses.length === 0
                    ? 'Our instructors are preparing courses. Please check back soon.'
                    : 'Try a different search term or clear the category and level filters.'
                }
              />
            </div>
          ) : (
            <>
              <p className="mt-8 text-sm text-slate-600">
                {filtered.length} course{filtered.length === 1 ? '' : 's'} found
              </p>
              <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((course) => (
                  <Card key={course.id} className="flex flex-col overflow-hidden">
                    {course.thumbnailUrl ? (
                      <img
                        src={course.thumbnailUrl}
                        alt={course.title}
                        className="h-44 w-full object-cover"
                      />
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
                      <h2 className="text-lg font-semibold leading-snug text-slate-900">
                        {course.title}
                      </h2>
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
                        <span className="text-base font-bold text-violet-700">
                          {formatPrice(course)}
                        </span>
                        <Link
                          to={`/courses/${course.id}`}
                          className="text-sm font-semibold text-violet-700 hover:underline"
                        >
                          View course
                        </Link>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </PublicLayout>
  )
}
