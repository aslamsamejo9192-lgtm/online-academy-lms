import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { Plus, Trash2, Upload } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { db, storage } from '../../lib/firebase'
import { Button, Card, Input, Select, Skeleton, Textarea } from '../../components/ui'

interface Category {
  id: string
  name: string
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'All Levels']

export default function CourseForm() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id && id !== 'new')
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(isEdit)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState<Category[]>([])

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [level, setLevel] = useState('Beginner')
  const [durationHours, setDurationHours] = useState('')
  const [price, setPrice] = useState('')
  const [isFree, setIsFree] = useState(false)
  const [isPublished, setIsPublished] = useState(false)
  const [objectives, setObjectives] = useState<string[]>([''])
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null)
  const [thumbnailUrl, setThumbnailUrl] = useState('')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const catSnap = await getDocs(collection(db, 'categories'))
        if (!cancelled) {
          setCategories(catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as { name: string }) })))
        }
        if (isEdit && id) {
          const snap = await getDoc(doc(db, 'courses', id))
          if (snap.exists() && !cancelled) {
            const data = snap.data() as Record<string, unknown>
            setTitle(String(data.title ?? ''))
            setDescription(String(data.description ?? ''))
            setCategoryId(String(data.categoryId ?? ''))
            setLevel(String(data.level ?? 'Beginner'))
            setDurationHours(String(data.durationHours ?? ''))
            setPrice(String(data.price ?? ''))
            setIsFree(Boolean(data.isFree))
            setIsPublished(Boolean(data.isPublished))
            const objs = Array.isArray(data.objectives) ? (data.objectives as string[]) : []
            setObjectives(objs.length > 0 ? objs : [''])
            setThumbnailUrl(String(data.thumbnailUrl ?? ''))
          }
        }
      } catch {
        if (!cancelled) setError('Could not load the course. Please try again.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [id, isEdit])

  const setObjective = (index: number, value: string) => {
    setObjectives((prev) => prev.map((o, i) => (i === index ? value : o)))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!title.trim()) {
      setError('A title is required.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const category = categories.find((c) => c.id === categoryId)
      const cleanObjectives = objectives.map((o) => o.trim()).filter(Boolean)
      const numericPrice = isFree ? 0 : Number(price) || 0
      const numericDuration = Number(durationHours) || 0

      let courseId = id
      if (!isEdit) {
        const refDoc = await addDoc(collection(db, 'courses'), {
          title: title.trim(),
          slug: slugify(title),
          description: description.trim(),
          instructorId: user.uid,
          instructorName: profile?.name ?? user.email ?? '',
          categoryId,
          categoryName: category?.name ?? '',
          level,
          durationHours: numericDuration,
          price: numericPrice,
          isFree,
          isPublished,
          objectives: cleanObjectives,
          createdAt: serverTimestamp(),
        })
        courseId = refDoc.id
      } else if (courseId) {
        await updateDoc(doc(db, 'courses', courseId), {
          title: title.trim(),
          slug: slugify(title),
          description: description.trim(),
          categoryId,
          categoryName: category?.name ?? '',
          level,
          durationHours: numericDuration,
          price: numericPrice,
          isFree,
          isPublished,
          objectives: cleanObjectives,
        })
      }

      if (thumbnailFile && courseId) {
        const storageRef = ref(storage, `courses/${courseId}/thumbnail`)
        await uploadBytes(storageRef, thumbnailFile)
        const url = await getDownloadURL(storageRef)
        await updateDoc(doc(db, 'courses', courseId), { thumbnailUrl: url })
      }

      navigate('/teacher/courses')
    } catch {
      setError('Could not save the course. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleThumbnail = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) setThumbnailFile(file)
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">{isEdit ? 'Edit Course' : 'New Course'}</h1>

      <form onSubmit={handleSubmit}>
        <Card>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="course-title">
                Title
              </label>
              <Input
                id="course-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. MDCAT Biology — Complete Course"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="course-desc">
                Description
              </label>
              <Textarea
                id="course-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will students learn in this course?"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="course-category">
                  Category
                </label>
                <Select id="course-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                  <option value="">Select a category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="course-level">
                  Level
                </label>
                <Select id="course-level" value={level} onChange={(e) => setLevel(e.target.value)}>
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="course-duration">
                  Duration (hours)
                </label>
                <Input
                  id="course-duration"
                  type="number"
                  min="0"
                  value={durationHours}
                  onChange={(e) => setDurationHours(e.target.value)}
                  placeholder="e.g. 40"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="course-price">
                  Price (PKR)
                </label>
                <Input
                  id="course-price"
                  type="number"
                  min="0"
                  value={isFree ? '0' : price}
                  onChange={(e) => setPrice(e.target.value)}
                  disabled={isFree}
                  placeholder="e.g. 5000"
                />
                <label className="mt-2 flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={isFree}
                    onChange={(e) => setIsFree(e.target.checked)}
                    className="h-4 w-4"
                  />
                  Free course
                </label>
              </div>
            </div>

            <div>
              <span className="mb-1 block text-sm font-medium text-gray-700">Learning objectives</span>
              <div className="space-y-2">
                {objectives.map((obj, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      value={obj}
                      onChange={(e) => setObjective(i, e.target.value)}
                      placeholder={`Objective ${i + 1}`}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setObjectives((prev) => prev.filter((_, idx) => idx !== i))}
                      disabled={objectives.length <= 1}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                className="mt-2"
                onClick={() => setObjectives((prev) => [...prev, ''])}
              >
                <Plus className="mr-1 h-4 w-4" /> Add objective
              </Button>
            </div>

            <div>
              <span className="mb-1 block text-sm font-medium text-gray-700">Thumbnail</span>
              {thumbnailUrl && !thumbnailFile && (
                <img src={thumbnailUrl} alt="Course thumbnail" className="mb-2 h-28 w-auto rounded-lg object-cover" />
              )}
              {thumbnailFile && (
                <p className="mb-2 text-sm text-gray-600">Selected: {thumbnailFile.name}</p>
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                <Upload className="h-4 w-4" />
                {thumbnailUrl || thumbnailFile ? 'Replace thumbnail' : 'Upload thumbnail'}
                <input type="file" accept="image/*" className="hidden" onChange={handleThumbnail} />
              </label>
            </div>

            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4"
              />
              Published (visible to students)
            </label>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create course'}
              </Button>
              <Button type="button" variant="outline" onClick={() => navigate('/teacher/courses')}>
                Cancel
              </Button>
            </div>
          </div>
        </Card>
      </form>
    </div>
  )
}
