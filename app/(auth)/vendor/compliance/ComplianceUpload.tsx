'use client'

import { useState, useRef } from 'react'
import { useUser } from '@clerk/nextjs'
import type { VendorDocument } from '@hawker/db'
import { addDocument, deleteDocument } from './actions'

interface ComplianceUploadProps {
  documents: VendorDocument[]
  vendorId: string
}

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  insurance: 'Insurance',
  permit: 'Permit',
  health_certificate: 'Health Certificate',
  other: 'Other',
}

function getExpiryStatus(expiresAt: string | null): {
  label: string
  className: string
} {
  if (!expiresAt) {
    return { label: 'No Expiry', className: 'bg-gray-100 text-gray-600' }
  }

  const expiry = new Date(expiresAt)
  const now = new Date()
  const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

  if (expiry < now) {
    return { label: 'Expired', className: 'bg-red-100 text-red-700' }
  }
  if (expiry <= thirtyDaysFromNow) {
    return { label: 'Expiring Soon', className: 'bg-yellow-100 text-yellow-700' }
  }
  return { label: 'Active', className: 'bg-green-100 text-green-700' }
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function ComplianceUpload({ documents: initialDocuments, vendorId }: ComplianceUploadProps) {
  const { user } = useUser()
  const [documents, setDocuments] = useState<VendorDocument[]>(initialDocuments)
  const [uploading, setUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle')
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setUploadError(null)

    const form = e.currentTarget
    const formData = new FormData(form)

    const file = fileInputRef.current?.files?.[0]
    if (!file) {
      setUploadError('Please select a PDF file.')
      return
    }

    if (file.type !== 'application/pdf') {
      setUploadError('Only PDF files are accepted.')
      return
    }

    setUploading(true)
    setUploadStatus('uploading')

    try {
      // Step 1: Get presigned upload URL from API
      const uploadRes = await fetch(`${apiUrl}/api/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          contentType: 'application/pdf',
          userId: user?.id ?? vendorId,
        }),
      })

      if (!uploadRes.ok) {
        throw new Error('Failed to get upload URL')
      }

      const { uploadUrl, key } = await uploadRes.json() as { uploadUrl: string; key: string }

      // Step 2: PUT file directly to R2
      const r2Res = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': 'application/pdf' },
      })

      if (!r2Res.ok) {
        throw new Error('Failed to upload file to storage')
      }

      // Step 3: Save document metadata via Server Action
      formData.set('r2Key', key)
      const result = await addDocument(formData)

      if (!result.success) {
        const errMsg = typeof result.errors === 'string'
          ? result.errors
          : JSON.stringify(result.errors)
        throw new Error(errMsg)
      }

      setUploadStatus('success')
      form.reset()
      if (fileInputRef.current) fileInputRef.current.value = ''

      // Refresh document list by re-fetching (page will revalidate via revalidatePath)
      // For immediate UI update, the page server component will re-render on next navigation.
      // Optimistic: trigger a soft reload after short delay.
      setTimeout(() => {
        window.location.reload()
      }, 800)
    } catch (err) {
      setUploadStatus('error')
      setUploadError(err instanceof Error ? err.message : 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  async function handleView(doc: VendorDocument) {
    setDownloadingId(doc.id)
    try {
      const res = await fetch(`${apiUrl}/api/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: doc.r2Key }),
      })

      if (!res.ok) {
        throw new Error('Failed to get download URL')
      }

      const { downloadUrl } = await res.json() as { downloadUrl: string }
      window.open(downloadUrl, '_blank')
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not open document')
    } finally {
      setDownloadingId(null)
    }
  }

  async function handleDelete(doc: VendorDocument) {
    if (!confirm(`Delete "${doc.label}"? This cannot be undone.`)) return

    setDeletingId(doc.id)
    try {
      const result = await deleteDocument(doc.id)
      if (result.success) {
        setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
      } else {
        alert(result.error)
      }
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-8">
      {/* Upload form */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Upload Document</h2>
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label htmlFor="documentType" className="block text-sm font-medium text-gray-700 mb-1">
              Document Type <span className="text-red-500">*</span>
            </label>
            <select
              id="documentType"
              name="documentType"
              required
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select type...</option>
              <option value="insurance">Insurance</option>
              <option value="permit">Permit</option>
              <option value="health_certificate">Health Certificate</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label htmlFor="label" className="block text-sm font-medium text-gray-700 mb-1">
              Label <span className="text-red-500">*</span>
            </label>
            <input
              id="label"
              name="label"
              type="text"
              required
              placeholder="e.g. General Liability Insurance 2026"
              maxLength={200}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="expiresAt" className="block text-sm font-medium text-gray-700 mb-1">
              Expiry Date <span className="text-gray-400">(optional)</span>
            </label>
            <input
              id="expiresAt"
              name="expiresAt"
              type="date"
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label htmlFor="file" className="block text-sm font-medium text-gray-700 mb-1">
              PDF File <span className="text-red-500">*</span>
            </label>
            <input
              id="file"
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              required
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {uploadError && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
              {uploadError}
            </p>
          )}

          {uploadStatus === 'success' && (
            <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded px-3 py-2">
              Document uploaded successfully.
            </p>
          )}

          <button
            type="submit"
            disabled={uploading}
            className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {uploading ? 'Uploading...' : 'Upload Document'}
          </button>
        </form>
      </div>

      {/* Document list */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Your Documents{' '}
          <span className="text-sm font-normal text-gray-500">({documents.length})</span>
        </h2>

        {documents.length === 0 ? (
          <p className="text-sm text-gray-500">No documents uploaded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  <th className="pb-3 pr-4">Label</th>
                  <th className="pb-3 pr-4">Type</th>
                  <th className="pb-3 pr-4">Expires</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Verified</th>
                  <th className="pb-3 pr-4">Uploaded</th>
                  <th className="pb-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {documents.map((doc) => {
                  const expiry = getExpiryStatus(doc.expiresAt)
                  return (
                    <tr key={doc.id}>
                      <td className="py-3 pr-4 font-medium text-gray-900">{doc.label}</td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-700">
                          {DOCUMENT_TYPE_LABELS[doc.documentType] ?? doc.documentType}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-gray-600">{formatDate(doc.expiresAt)}</td>
                      <td className="py-3 pr-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${expiry.className}`}>
                          {expiry.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        {doc.isVerified ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">
                            Unverified
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-gray-500">
                        {formatDate(doc.createdAt.toISOString().split('T')[0])}
                      </td>
                      <td className="py-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleView(doc)}
                            disabled={downloadingId === doc.id}
                            className="text-blue-600 hover:underline text-xs disabled:opacity-50"
                          >
                            {downloadingId === doc.id ? 'Opening...' : 'View'}
                          </button>
                          <button
                            onClick={() => handleDelete(doc)}
                            disabled={deletingId === doc.id}
                            className="text-red-600 hover:underline text-xs disabled:opacity-50"
                          >
                            {deletingId === doc.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
