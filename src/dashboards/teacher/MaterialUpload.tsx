import { useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore'
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage'
import { Download, Trash2, Upload } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { db, storage } from '../../lib/firebase'
import { Button, Card, EmptyState, Input, Select, Skeleton } from '../../components/ui'

type MaterialType = 'notes' | 'mcqs' | 'pastpaper' | 'assignment' | 'other'

interface Course {
  id: string
  title: string
}

interface Material {
  id: string
  title: string
  type: MaterialType
  fileUrl: string
  fileName: string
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

const TYPE_LABELS: Record<MaterialType, string> = {
  notes: 'Notes',
  mcqs: 'MCQs',
  pastpaper: 'Past Paper',
  assignment: 'Assignment',
  other: 'Other',
}

export default function MaterialUpload() {
  const { user } = useAuth()
  const [courses, setCourses] = useState<Course[]>([])
  const [selectedCourseId, setSelectedCourseId] = useState('')
  const [materials, setMaterials] = useState<Material[]>([])
  const [loadingCourses, setLoadingCourses] = useState(true)
  const [loadingMaterials, setLoadingMaterials] = useState(false)
  const [title, setTitle] = useState('')
  const [type, setType] = useState<MaterialType>('notes')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    const load = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'courses'), where('instructorId', '==', user.uid)))
        if (!cancelled) setCourses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as { title: string }) })))
      } finally {
        if (!cancelled) setLoadingCourses(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [user])

  const loadMaterials = async (courseId: string) => {
    setLoadingMaterials(true)
    try {
      const snap = await getDocs(query(collection(db, 'materials'), where('courseId', '==', courseId)))
      const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Material, 'id'>) }))
      rows.sort((a, b) => {
        const ta = a.createdAt as { toMillis?: () => number } | undefined
        const tb = b.createdAt as { toMillis?: () => number } | undefined
        return (tb?.toMillis?.() ?? 0) - (ta?.toMillis?.() ?? 0)
      })
      setMaterials(rows)
    } finally {
      setLoadingMaterials(false)
    }
  }

  const handleCourseChange = (courseId: string) => {
    setSelectedCourseId(courseId)
    setMaterials([])
    if (courseId) void loadMaterials(courseId)
  }

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) setFile(f)
  }

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault()
    if (!user || !selectedCourseId) return
    if (!file || !title.trim()) {
      setError('A title and a file are required.')
      return
    }
    setUploading(true)
    setError('')
    try {
      const storageRef = ref(storage, `courses/${selectedCourseId}/materials/${Date.now()}-${file.name}`)
      await uploadBytes(storageRef, file)
      const fileUrl = await getDownloadURL(storageRef)
      await addDoc(collection(db, 'materials'), {
        courseId: selectedCourseId,
        instructorId: user?.uid ?? '',
        title: title.trim(),
        type,
        fileUrl,
        fileName: file.name,
        uploadedBy: user.uid,
        isFree: false,
        createdAt: serverTimestamp(),
      })
      setTitle('')
      setFile(null)
      await loadMaterials(selectedCourseId)
    } catch {
      setError('Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (material: Material) => {
    setDeletingId(material.id)
    try {
      await deleteDoc(doc(db, 'materials', material.id))
      setMaterials((prev) => prev.filter((m) => m.id !== material.id))
    } finally {
      setDeletingId(null)
    }
  }

  if (loadingCourses) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Study Materials</h1>

      <Card>
        <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="material-course">
          Course
        </label>
        <Select id="material-course" value={selectedCourseId} onChange={(e) => handleCourseChange(e.target.value)}>
          <option value="">Select a course</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </Select>
      </Card>

      {selectedCourseId && (
        <Card>
          <h2 className="mb-3 text-base font-semibold text-gray-900">Upload material</h2>
          <form onSubmit={handleUpload} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="material-title">Title</label>
              <Input id="material-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Chapter 1 Notes" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="material-type">Type</label>
              <Select id="material-type" value={type} onChange={(e) => setType(e.target.value as MaterialType)}>
                {(Object.keys(TYPE_LABELS) as MaterialType[]).map((t) => (
                  <option key={t} value={t}>
                    {TYPE_LABELS[t]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                <Upload className="h-4 w-4" /> {file ? file.name : 'Choose file'}
                <input type="file" className="hidden" onChange={handleFile} />
              </label>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" disabled={uploading || !file}>
              {uploading ? 'Uploading…' : 'Upload material'}
            </Button>
          </form>
        </Card>
      )}

      {!selectedCourseId ? (
        <EmptyState title="No course selected" description="Pick one of your courses to upload and manage its materials." />
      ) : loadingMaterials ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : materials.length === 0 ? (
        <EmptyState title="No materials yet" description="Upload notes, MCQs or past papers for this course." />
      ) : (
        <Card>
          <ul className="divide-y">
            {materials.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900">{m.title}</p>
                  <p className="text-xs text-gray-500">
                    {TYPE_LABELS[m.type]} · {m.fileName}
                    {fmtDate(m.createdAt) ? ` · ${fmtDate(m.createdAt)}` : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <a href={m.fileUrl} target="_blank" rel="noreferrer">
                    <Button variant="outline">
                      <Download className="mr-1 h-4 w-4" /> Download
                    </Button>
                  </a>
                  <Button variant="outline" onClick={() => void handleDelete(m)} disabled={deletingId === m.id}>
                    <Trash2 className="mr-1 h-4 w-4" /> Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
