'use client'

import { useRef } from 'react'
import { useSearchBox } from 'react-instantsearch'

export default function EventSearchBox() {
  const { refine } = useSearchBox()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      refine(value)
    }, 300)
  }

  return (
    <input
      type="search"
      onChange={handleChange}
      placeholder="Search events, markets, vendors..."
      className="w-full max-w-md px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
    />
  )
}
