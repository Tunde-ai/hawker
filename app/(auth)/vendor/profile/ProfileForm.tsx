'use client'

import { useUser } from '@clerk/nextjs'
import Image from 'next/image'
import { useRef, useState } from 'react'
import { upsertVendorProfile, saveLogoKey } from './actions'
import type { Vendor } from '@hawker/db'

type UploadState = 'idle' | 'uploading' | 'done' | 'error'

interface ProfileFormProps {
  vendor: Vendor | null
}

export default function ProfileForm({ vendor }: ProfileFormProps) {
  const { user } = useUser()
  const formRef = useRef<HTMLFormElement>(null)

  const [uploadState, setUploadState] = useState<UploadState>('idle')
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [logoKey, setLogoKey] = useState<string | null>(vendor?.logoUrl ?? null)

  const [submitMessage, setSubmitMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [categoriesInput, setCategoriesInput] = useState<string>(
    vendor?.productCategories?.join(', ') ?? '',
  )

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !user) return

    setUploadState('uploading')
    setUploadError(null)

    try {
      // Step 1: Request presigned URL from Fastify API
      const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'
      const res = await fetch(`${apiUrl}/api/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: file.name,
          contentType: file.type,
          userId: user.id,
        }),
      })

      if (!res.ok) {
        throw new Error(`Failed to get upload URL: ${res.status}`)
      }

      const { uploadUrl, key } = (await res.json()) as {
        uploadUrl: string
        key: string
      }

      // Step 2: Upload directly to R2 — do NOT set Content-Type manually
      const uploadRes = await fetch(uploadUrl, {
        method: 'PUT',
        body: file,
      })

      if (!uploadRes.ok) {
        throw new Error(`R2 upload failed: ${uploadRes.status}`)
      }

      // Step 3: Save the R2 key via Server Action
      const saveResult = await saveLogoKey(key)
      if (!saveResult.success) {
        throw new Error(saveResult.error)
      }

      setLogoKey(key)
      setUploadState('done')
    } catch (err) {
      setUploadState('error')
      setUploadError(err instanceof Error ? err.message : 'Upload failed')
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSubmitMessage(null)

    const formData = new FormData(e.currentTarget)

    // Handle productCategories — parse tag chips input into JSON array string
    formData.delete('productCategories')
    const categories = categoriesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    formData.set('productCategories', JSON.stringify(categories))

    // Handle isPublic checkbox (unchecked = not present in FormData)
    const isPublicChecked = (
      e.currentTarget.elements.namedItem('isPublic') as HTMLInputElement
    )?.checked
    formData.set('isPublic', String(isPublicChecked))

    // Include current logo key if set
    if (logoKey) {
      formData.set('logoUrl', logoKey)
    }

    const result = await upsertVendorProfile(formData)

    if (result.success) {
      setSubmitMessage({ type: 'success', text: 'Profile saved successfully.' })
    } else {
      const errorText =
        typeof result.errors === 'string'
          ? result.errors
          : Object.entries(result.errors)
              .map(([field, msgs]) => `${field}: ${msgs.join(', ')}`)
              .join('; ')
      setSubmitMessage({ type: 'error', text: errorText })
    }
  }

  const logoPreviewUrl = logoKey
    ? `${process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? ''}/${logoKey}`
    : null

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      {/* Business Name */}
      <div>
        <label
          htmlFor="businessName"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Business Name <span className="text-red-500">*</span>
        </label>
        <input
          id="businessName"
          name="businessName"
          type="text"
          required
          maxLength={100}
          defaultValue={vendor?.businessName ?? ''}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="Your business name"
        />
      </div>

      {/* Description */}
      <div>
        <label
          htmlFor="description"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Description
        </label>
        <textarea
          id="description"
          name="description"
          maxLength={1000}
          rows={4}
          defaultValue={vendor?.description ?? ''}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
          placeholder="Tell customers about your business (max 1000 characters)"
        />
        <p className="text-xs text-gray-500 mt-1">
          {vendor?.description?.length ?? 0}/1000 characters
        </p>
      </div>

      {/* Product Categories */}
      <div>
        <label
          htmlFor="productCategories"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Product Categories
        </label>
        <input
          id="productCategories"
          type="text"
          value={categoriesInput}
          onChange={(e) => setCategoriesInput(e.target.value)}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="e.g. Jams, Honey, Baked Goods (comma-separated)"
        />
        {/* Tag chips preview */}
        {categoriesInput && (
          <div className="flex flex-wrap gap-1 mt-2">
            {categoriesInput
              .split(',')
              .map((c) => c.trim())
              .filter(Boolean)
              .map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800"
                >
                  {cat}
                </span>
              ))}
          </div>
        )}
      </div>

      {/* Home Base */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="homeBaseLat"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Home Base Latitude
          </label>
          <input
            id="homeBaseLat"
            name="homeBaseLat"
            type="number"
            step="any"
            min="-90"
            max="90"
            defaultValue={vendor?.homeBaseLat ?? ''}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="e.g. 25.7617"
          />
        </div>
        <div>
          <label
            htmlFor="homeBaseLng"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Home Base Longitude
          </label>
          <input
            id="homeBaseLng"
            name="homeBaseLng"
            type="number"
            step="any"
            min="-180"
            max="180"
            defaultValue={vendor?.homeBaseLng ?? ''}
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="e.g. -80.1918"
          />
        </div>
      </div>

      {/* Travel Range */}
      <div>
        <label
          htmlFor="travelRangeMiles"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Travel Range:{' '}
          <span id="travel-range-display" className="font-semibold">
            {vendor?.travelRangeMiles ?? 50} miles
          </span>
        </label>
        <input
          id="travelRangeMiles"
          name="travelRangeMiles"
          type="range"
          min={0}
          max={500}
          step={5}
          defaultValue={vendor?.travelRangeMiles ?? 50}
          className="w-full accent-indigo-600"
          onInput={(e) => {
            const display = document.getElementById('travel-range-display')
            if (display) {
              display.textContent = `${(e.target as HTMLInputElement).value} miles`
            }
          }}
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>0 mi</span>
          <span>500 mi</span>
        </div>
      </div>

      {/* Instagram URL */}
      <div>
        <label
          htmlFor="instagramUrl"
          className="block text-sm font-medium text-gray-700 mb-1"
        >
          Instagram URL
        </label>
        <input
          id="instagramUrl"
          name="instagramUrl"
          type="url"
          defaultValue={vendor?.instagramUrl ?? ''}
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="https://instagram.com/yourbusiness"
        />
      </div>

      {/* Is Public */}
      <div className="flex items-center gap-2">
        <input
          id="isPublic"
          name="isPublic"
          type="checkbox"
          defaultChecked={vendor?.isPublic ?? true}
          className="h-4 w-4 text-indigo-600 border-gray-300 rounded"
        />
        <label htmlFor="isPublic" className="text-sm text-gray-700">
          Make my profile publicly visible
        </label>
      </div>

      {/* Logo Upload */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Business Logo
        </label>

        {/* Current logo preview */}
        {logoPreviewUrl && (
          <div className="mb-3">
            <Image
              src={logoPreviewUrl}
              alt="Business logo"
              width={120}
              height={120}
              unoptimized
              className="rounded-lg object-cover border border-gray-200"
            />
          </div>
        )}

        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleLogoChange}
          className="block text-sm text-gray-600 file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
        />

        {uploadState === 'uploading' && (
          <p className="text-sm text-indigo-600 mt-1">Uploading...</p>
        )}
        {uploadState === 'done' && (
          <p className="text-sm text-green-600 mt-1">Logo uploaded successfully.</p>
        )}
        {uploadState === 'error' && (
          <p className="text-sm text-red-600 mt-1">
            Upload error: {uploadError}
          </p>
        )}
      </div>

      {/* Submit feedback */}
      {submitMessage && (
        <div
          className={`rounded-md px-4 py-3 text-sm ${
            submitMessage.type === 'success'
              ? 'bg-green-50 text-green-800 border border-green-200'
              : 'bg-red-50 text-red-800 border border-red-200'
          }`}
        >
          {submitMessage.text}
        </div>
      )}

      {/* Submit button */}
      <button
        type="submit"
        className="w-full bg-indigo-600 text-white py-2 px-4 rounded-md text-sm font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors"
      >
        Save Profile
      </button>
    </form>
  )
}
