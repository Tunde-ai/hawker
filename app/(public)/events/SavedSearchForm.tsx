'use client'

import { useState } from 'react'
import { useInstantSearch } from 'react-instantsearch'

export default function SavedSearchForm() {
  const { uiState } = useInstantSearch()
  const [isOpen, setIsOpen] = useState(false)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const handleSave = async () => {
    if (!name.trim()) return
    setSaving(true)
    setMessage(null)
    try {
      const res = await fetch('/api/saved-searches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), algoliaParams: uiState }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMessage((data as { error?: string }).error ?? 'Failed to save search.')
      } else {
        setMessage('Search saved!')
        setName('')
        setTimeout(() => {
          setIsOpen(false)
          setMessage(null)
        }, 1500)
      }
    } catch {
      setMessage('Network error. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1 text-sm text-gray-600 border border-gray-300 rounded px-3 py-1 hover:bg-gray-50"
        aria-label="Save current search"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
          />
        </svg>
        Save Search
      </button>

      {isOpen && (
        <div className="absolute right-0 top-10 z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-4 w-72">
          <h3 className="text-sm font-semibold text-gray-800 mb-2">Save this search</h3>
          <p className="text-xs text-gray-500 mb-3">
            Get notified when new events match your current filters.
          </p>
          <input
            type="text"
            placeholder="Search name (e.g. Farmers markets near me)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
            className="w-full px-3 py-2 border border-gray-300 rounded text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus
          />
          {message && (
            <p
              className={`text-xs mb-2 ${
                message === 'Search saved!' ? 'text-green-600' : 'text-red-600'
              }`}
            >
              {message}
            </p>
          )}
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => {
                setIsOpen(false)
                setName('')
                setMessage(null)
              }}
              className="text-sm text-gray-600 hover:text-gray-800"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !name.trim()}
              className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
