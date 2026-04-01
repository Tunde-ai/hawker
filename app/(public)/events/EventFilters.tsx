'use client'

import { useState } from 'react'
import { useRefinementList, useRange } from 'react-instantsearch'
import { Configure } from 'react-instantsearch'

// Human-readable labels for eventType facet values
const EVENT_TYPE_LABELS: Record<string, string> = {
  farmers_market: 'Farmers Market',
  food_festival: 'Food Festival',
  craft_fair: 'Craft Fair',
  flea_market: 'Flea Market',
  pop_up: 'Pop-Up Market',
  street_fair: 'Street Fair',
  holiday_market: 'Holiday Market',
  artisan_market: 'Artisan Market',
}

// Verification status values — hardcoded because verificationStatus is
// configured as filterOnly(verificationStatus) in Algolia index settings.
// filterOnly attributes do NOT return facet counts, so we cannot rely on
// useRefinementList's dynamic items. We render hardcoded checkboxes instead.
const VERIFICATION_STATUS_VALUES = ['verified', 'pending', 'unverified']

const VERIFICATION_STATUS_LABELS: Record<string, string> = {
  verified: 'Verified',
  pending: 'Pending Review',
  unverified: 'Unverified',
}

// Distance presets in miles, converted to meters for Algolia aroundRadius.
const DISTANCE_PRESETS = [
  { label: '25 miles', miles: 25, meters: 40234 },
  { label: '50 miles', miles: 50, meters: 80467 },
  { label: '100 miles', miles: 100, meters: 160934 },
  { label: 'Any distance', miles: null, meters: 'all' as const },
]

// Calculates Unix timestamp ranges for date presets.
function getDatePresetFilters(preset: string): string[] {
  const now = Math.floor(Date.now() / 1000)

  if (preset === 'this-weekend') {
    // Next Friday 6PM to Sunday 11:59PM
    const today = new Date()
    const dayOfWeek = today.getDay() // 0 = Sunday, 5 = Friday, 6 = Saturday
    const daysUntilFriday = (5 - dayOfWeek + 7) % 7 || 7
    const friday = new Date(today)
    friday.setDate(today.getDate() + daysUntilFriday)
    friday.setHours(18, 0, 0, 0)
    const sunday = new Date(friday)
    sunday.setDate(friday.getDate() + 2)
    sunday.setHours(23, 59, 59, 999)
    const fridayUnix = Math.floor(friday.getTime() / 1000)
    const sundayUnix = Math.floor(sunday.getTime() / 1000)
    return [`startDateUnix >= ${fridayUnix}`, `startDateUnix <= ${sundayUnix}`]
  }

  if (preset === 'next-7') {
    return [`startDateUnix >= ${now}`, `startDateUnix <= ${now + 7 * 86400}`]
  }

  if (preset === 'next-30') {
    return [`startDateUnix >= ${now}`, `startDateUnix <= ${now + 30 * 86400}`]
  }

  return []
}

function EventTypeFilter() {
  const { items, refine } = useRefinementList({ attribute: 'eventType' })

  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
        Event Type
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-gray-400">No types available</p>
      ) : (
        <ul className="space-y-0.5">
          {items.map((item) => (
            <li key={item.value} className="flex items-center gap-2 py-1">
              <input
                type="checkbox"
                id={`event-type-${item.value}`}
                checked={item.isRefined}
                onChange={() => refine(item.value)}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <label
                htmlFor={`event-type-${item.value}`}
                className="flex-1 text-sm text-gray-700 cursor-pointer"
              >
                {EVENT_TYPE_LABELS[item.value] ?? item.label}
              </label>
              <span className="text-xs text-gray-400 bg-gray-100 rounded-full px-1.5 py-0.5">
                {item.count}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function VerificationStatusFilter() {
  // useRefinementList provides the refine function — we call it with hardcoded values
  // because filterOnly attributes don't return facet counts.
  const { items, refine } = useRefinementList({ attribute: 'verificationStatus' })

  const refinedValues = new Set(items.filter((i) => i.isRefined).map((i) => i.value))

  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
        Verification Status
      </h3>
      <ul className="space-y-0.5">
        {VERIFICATION_STATUS_VALUES.map((status) => (
          <li key={status} className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              id={`verification-status-${status}`}
              checked={refinedValues.has(status)}
              onChange={() => refine(status)}
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <label
              htmlFor={`verification-status-${status}`}
              className="flex-1 text-sm text-gray-700 cursor-pointer"
            >
              {VERIFICATION_STATUS_LABELS[status]}
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}

function BoothFeeFilter() {
  const { range, refine } = useRange({ attribute: 'boothFeeMinNum' })
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')

  const handleApply = () => {
    const minVal = min === '' ? range.min : Number(min)
    const maxVal = max === '' ? range.max : Number(max)
    refine([minVal ?? 0, maxVal ?? 99999])
  }

  return (
    <div>
      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
        Booth Fee
      </h3>
      <div className="flex gap-2 items-center">
        <input
          type="number"
          placeholder="Min"
          value={min}
          onChange={(e) => setMin(e.target.value)}
          onBlur={handleApply}
          min={0}
          className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
          aria-label="Minimum booth fee"
        />
        <span className="text-gray-400 text-sm">–</span>
        <input
          type="number"
          placeholder="Max"
          value={max}
          onChange={(e) => setMax(e.target.value)}
          onBlur={handleApply}
          min={0}
          className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
          aria-label="Maximum booth fee"
        />
        <button
          onClick={handleApply}
          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
        >
          Apply
        </button>
      </div>
      {(range.min !== undefined || range.max !== undefined) && (
        <p className="text-xs text-gray-400 mt-1">
          Range: ${range.min ?? 0} – ${range.max ?? '∞'}
        </p>
      )}
    </div>
  )
}

interface EventFiltersProps {
  numericFilters: string[]
  onNumericFiltersChange: (filters: string[]) => void
  selectedDistance: number | 'all' | null
  onDistanceChange: (meters: number | 'all' | null) => void
}

export default function EventFilters({
  numericFilters,
  onNumericFiltersChange,
  selectedDistance,
  onDistanceChange,
}: EventFiltersProps) {
  const [selectedDatePreset, setSelectedDatePreset] = useState<string>('all')

  const handleDatePresetChange = (preset: string) => {
    setSelectedDatePreset(preset)
    onNumericFiltersChange(getDatePresetFilters(preset))
  }

  return (
    <aside className="w-72 bg-white border-r p-4 overflow-y-auto h-full flex-shrink-0">
      {/* Event Type */}
      <EventTypeFilter />

      <hr className="my-4 border-gray-100" />

      {/* Verification Status */}
      <VerificationStatusFilter />

      <hr className="my-4 border-gray-100" />

      {/* Date Range */}
      <div>
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
          Date Range
        </h3>
        <ul className="space-y-0.5">
          {[
            { value: 'all', label: 'All Dates' },
            { value: 'this-weekend', label: 'This Weekend' },
            { value: 'next-7', label: 'Next 7 Days' },
            { value: 'next-30', label: 'Next 30 Days' },
          ].map((option) => (
            <li key={option.value} className="flex items-center gap-2 py-1">
              <input
                type="radio"
                id={`date-preset-${option.value}`}
                name="date-preset"
                checked={selectedDatePreset === option.value}
                onChange={() => handleDatePresetChange(option.value)}
                className="h-4 w-4 border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <label
                htmlFor={`date-preset-${option.value}`}
                className="text-sm text-gray-700 cursor-pointer"
              >
                {option.label}
              </label>
            </li>
          ))}
        </ul>
        {numericFilters.length > 0 && (
          <Configure numericFilters={numericFilters} />
        )}
      </div>

      <hr className="my-4 border-gray-100" />

      {/* Distance */}
      <div>
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
          Distance
        </h3>
        <ul className="flex flex-col gap-1">
          {DISTANCE_PRESETS.map((preset) => (
            <li key={preset.label} className="flex items-center gap-2">
              <input
                type="radio"
                id={`distance-${preset.label}`}
                name="distance"
                checked={selectedDistance === preset.meters}
                onChange={() => onDistanceChange(preset.meters as number | 'all')}
                className="h-4 w-4 border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <label
                htmlFor={`distance-${preset.label}`}
                className="text-sm text-gray-700 cursor-pointer"
              >
                {preset.label}
              </label>
            </li>
          ))}
          <li className="flex items-center gap-2">
            <input
              type="radio"
              id="distance-none"
              name="distance"
              checked={selectedDistance === null}
              onChange={() => onDistanceChange(null)}
              className="h-4 w-4 border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <label
              htmlFor="distance-none"
              className="text-sm text-gray-700 cursor-pointer"
            >
              No preference
            </label>
          </li>
        </ul>
        {selectedDistance !== null && (
          <Configure aroundRadius={selectedDistance} />
        )}
        <p className="text-xs text-gray-400 mt-2">
          Set your location first using the &apos;Near Me&apos; button above.
        </p>
      </div>

      <hr className="my-4 border-gray-100" />

      {/* Booth Fee */}
      <BoothFeeFilter />
    </aside>
  )
}
