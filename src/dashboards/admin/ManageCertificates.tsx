import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
} from 'firebase/firestore'
import { Search, Trash2 } from 'lucide-react'
import { db } from '../../lib/firebase'
import { Button, Card, EmptyState, Input, Modal, Skeleton } from '../../components/ui'

interface Certificate {
  id: string
  certificateId: string
  studentId?: string
  studentName?: string
  courseId?: string
  courseTitle?: string
  issuedAt?: unknown
}

function fmtDate(v: unknown): string {
  if (!v) return ''
  const d =
    typeof v === 'object' && v !== null && 'toDate' in v && typeof (v as { toDate: () => Date }).toDate === 'function'
      ? (v as { toDate: () => Date }).toDate()
      : new Date(v as string | number)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString()
}

export default function ManageCertificates() {
  const [loading, setLoading] = useState(true)
  const [certificates, setCertificates] = useState<Certificate[]>([])
  const [lookupId, setLookupId] = useState('')
  const [lookupResult, setLookupResult] = useState<Certificate | 'not-found' | null>(null)
  const [lookingUp, setLookingUp] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState<Certificate | null>(null)

  const load = async () => {
    const snap = await getDocs(collection(db, 'certificates'))
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Certificate, 'id'>) }))
    rows.sort((a, b) => {
      const ta = a.issuedAt as { toMillis?: () => number } | undefined
      const tb = b.issuedAt as { toMillis?: () => number } | undefined
      return (tb?.toMillis?.() ?? 0) - (ta?.toMillis?.() ?? 0)
    })
    setCertificates(rows)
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

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault()
    const id = lookupId.trim()
    if (!id) return
    setLookingUp(true)
    setLookupResult(null)
    try {
      const snap = await getDocs(query(collection(db, 'certificates'), where('certificateId', '==', id)))
      const found = snap.docs[0]
      setLookupResult(
        found ? { id: found.id, ...(found.data() as Omit<Certificate, 'id'>) } : 'not-found',
      )
    } finally {
      setLookingUp(false)
    }
  }

  const confirmRevoke = async () => {
    if (!revokeTarget) return
    await deleteDoc(doc(db, 'certificates', revokeTarget.id))
    setCertificates((prev) => prev.filter((c) => c.id !== revokeTarget.id))
    if (lookupResult && lookupResult !== 'not-found' && lookupResult.id === revokeTarget.id) {
      setLookupResult('not-found')
    }
    setRevokeTarget(null)
  }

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
        <h1 className="text-2xl font-bold text-gray-900">Certificates</h1>
        <p className="text-sm text-gray-500">{certificates.length} certificate{certificates.length === 1 ? '' : 's'} issued.</p>
      </div>

      <Card>
        <h2 className="mb-3 text-base font-semibold text-gray-900">Verify a certificate</h2>
        <form onSubmit={handleLookup} className="flex flex-wrap gap-2">
          <div className="min-w-0 flex-1">
            <Input value={lookupId} onChange={(e) => setLookupId(e.target.value)} placeholder="Enter certificate ID…" />
          </div>
          <Button type="submit" disabled={lookingUp}>
            <Search className="mr-1 h-4 w-4" /> {lookingUp ? 'Checking…' : 'Verify'}
          </Button>
        </form>
        {lookupResult === 'not-found' && (
          <p className="mt-3 text-sm font-medium text-red-600">No certificate found with that ID.</p>
        )}
        {lookupResult && lookupResult !== 'not-found' && (
          <div className="mt-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm">
            <p className="font-semibold text-green-800">Certificate is valid.</p>
            <p className="text-green-800">
              {lookupResult.studentName ?? 'Student'} · {lookupResult.courseTitle ?? lookupResult.courseId ?? 'Course'}
            </p>
            <p className="text-green-700">Issued {fmtDate(lookupResult.issuedAt) || '—'}</p>
          </div>
        )}
      </Card>

      {certificates.length === 0 ? (
        <EmptyState title="No certificates yet" description="Certificates issued to students will appear here." />
      ) : (
        <div className="space-y-3">
          {certificates.map((c) => (
            <Card key={c.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-gray-900">{c.certificateId}</h2>
                  <p className="text-sm text-gray-600">
                    {c.studentName ?? 'Student'} · {c.courseTitle ?? c.courseId ?? 'Course'}
                  </p>
                  <p className="text-xs text-gray-500">Issued {fmtDate(c.issuedAt) || '—'}</p>
                </div>
                <Button variant="outline" onClick={() => setRevokeTarget(c)}>
                  <Trash2 className="mr-1 h-4 w-4" /> Revoke
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={revokeTarget !== null} onClose={() => setRevokeTarget(null)} title="Revoke certificate?">
        <p className="text-sm text-gray-600">
          This will permanently delete certificate “{revokeTarget?.certificateId}”. The student will no longer
          be able to verify it. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setRevokeTarget(null)}>Cancel</Button>
          <Button onClick={() => void confirmRevoke()}>Revoke</Button>
        </div>
      </Modal>
    </div>
  )
}
