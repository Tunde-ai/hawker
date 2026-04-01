'use client'

import { useState } from 'react'
import { Configure } from 'react-instantsearch'

interface GeoLocation {
  lat: number
  lng: number
}

function getWeekendTimestamps(): [number, number] {
  const now = new Date()
  const day = now.getDay() // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat

  // Find next Friday (or today if Friday/Saturday/Sunday)
  let daysUntilFriday: number
  if (day === 5) {
    daysUntilFriday = 0 // Today is Friday
  } else if (day === 6) {
    daysUntilFriday = -1 // Yesterday was Friday
  } else if (day === 0) {
    daysUntilFriday = -2 // Two days ago was Friday
  } else {
    daysUntilFriday = 5 - day // Days until next Friday
  }

  const friday = new Date(now)
  friday.setDate(now.getDate() + daysUntilFriday)
  friday.setHours(18, 0, 0, 0) // Friday 6 PM

  const sunday = new Date(friday)
  sunday.setDate(friday.getDate() + 2)
  sunday.setHours(23, 59, 59, 999) // Sunday 11:59 PM

  return [Math.floor(friday.getTime() / 1000), Math.floor(sunday.getTime() / 1000)]
}

export default function NearMeButton() {
  const [location, setLocation] = useState<GeoLocation | null>(null)
  const [loading, setLoading] = useState(false)

  const [fridayUnix, sundayUnix] = getWeekendTimestamps()

  function handleClick() {
    if (!navigator.geolocation) {
      console.warn('Geolocation is not supported by your browser')
      return
    }

    setLoading(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
        setLoading(false)
      },
      (error) => {
        console.warn('Geolocation error:', error.message)
        setLoading(false)
      },
    )
  }

  return (
    <>
      {location && (
        <Configure
          aroundLatLng={`${location.lat},${location.lng}`}
          aroundRadius={80000}
          numericFilters={[
            `startDateUnix >= ${fridayUnix}`,
            `startDateUnix <= ${sundayUnix}`,
          ]}
        />
      )}
      <button
        onClick={handleClick}
        disabled={loading}
        className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
      >
        <span>&#128205;</span>
        {loading ? 'Locating...' : 'Events Near Me This Weekend'}
      </button>
    </>
  )
}
