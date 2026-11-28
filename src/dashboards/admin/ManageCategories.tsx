import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { db } from '../../lib/firebase'
import { Button, Card, EmptyState, Input, Modal, Skeleton, Textarea } from '../../components/ui'

interface Category {
  id: string
  name: string
  slug: string
  description?: string
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export default function ManageCategories() {
  const [loading, setLoading] = useState(true)
  const [categories, setCategories] = useState<Category[]>([])
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null)

  const load = async () => {
    const snap = await getDocs(collection(db, 'categories'))
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
    rows.sort((a, b) => a.name.localeCompare(b.name))
    setCategories(rows)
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

  const openNew = () => {
    setEditing(null)
    setName('')
    setDescription('')
    setError('')
    setFormOpen(true)
  }

  const openEdit = (c: Category) => {
    setEditing(c)
    setName(c.name)
    setDescription(c.description ?? '')
    setError('')
    setFormOpen(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('A name is required.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const payload = { name: name.trim(), slug: slugify(name), description: description.trim() }
      if (editing) {
        await updateDoc(doc(db, 'categories', editing.id), payload)
      } else {
        await addDoc(collection(db, 'categories'), { ...payload, createdAt: serverTimestamp() })
      }
      setFormOpen(false)
      await load()
    } catch {
      setError('Could not save the category. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    await deleteDoc(doc(db, 'categories', deleteTarget.id))
    setDeleteTarget(null)
    await load()
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Categories</h1>
          <p className="text-sm text-gray-500">{categories.length} categor{categories.length === 1 ? 'y' : 'ies'}.</p>
        </div>
        <Button onClick={openNew}>
          <Plus className="mr-2 h-4 w-4" /> New Category
        </Button>
      </div>

      {categories.length === 0 ? (
        <EmptyState title="No categories yet" description="Create a category to organize courses." />
      ) : (
        <div className="space-y-3">
          {categories.map((c) => (
            <Card key={c.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">{c.name}</h2>
                  <p className="text-xs text-gray-500">/{c.slug}</p>
                  {c.description && <p className="mt-1 text-sm text-gray-600">{c.description}</p>}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => openEdit(c)}>
                    <Pencil className="mr-1 h-4 w-4" /> Edit
                  </Button>
                  <Button variant="outline" onClick={() => setDeleteTarget(c)}>
                    <Trash2 className="mr-1 h-4 w-4" /> Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Category' : 'New Category'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="cat-name">Name</label>
            <Input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Biology" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="cat-desc">Description (optional)</label>
            <Textarea id="cat-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does this category cover?" />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save category'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Delete category?">
        <p className="text-sm text-gray-600">
          This will permanently delete the category “{deleteTarget?.name}”. Courses using it will keep their
          stored category name. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={() => void confirmDelete()}>Delete</Button>
        </div>
      </Modal>
    </div>
  )
}
