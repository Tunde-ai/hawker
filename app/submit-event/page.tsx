'use client'

import { useActionState } from 'react'
import { submitEvent } from './actions'
import type { SubmitEventResult } from './actions'

// SubmitEvent — vendor event submission form
// Protected by Clerk middleware (not in publicRoutes in middleware.ts)
// Vendors earn the Pioneer badge when their submitted event is approved by admin.

const initialState: SubmitEventResult | null = null

function FieldError({ errors, field }: { errors: Record<string, string[]> | string; field: string }) {
  if (typeof errors === 'string') return null
  const msgs = errors[field]
  if (!msgs?.length) return null
  return (
    <ul className="mt-1 text-sm text-red-600 space-y-0.5">
      {msgs.map((m, i) => (
        <li key={i}>{m}</li>
      ))}
    </ul>
  )
}

export default function SubmitEventPage() {
  const [state, formAction, isPending] = useActionState(
    async (_prev: SubmitEventResult | null, formData: FormData) => {
      return await submitEvent(formData)
    },
    initialState
  )

  if (state?.success) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-10 max-w-md w-full text-center">
          <div className="text-5xl mb-4">🎉</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Event Submitted!</h1>
          <p className="text-gray-600 mb-4">
            Your event has been submitted for review!
          </p>
          <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-4 py-3">
            Once an admin approves your event, you&apos;ll earn the{' '}
            <strong>Pioneer badge</strong> — awarded to early community contributors.
          </p>
          <a
            href="/dashboard"
            className="mt-6 inline-block bg-gray-900 text-white rounded-lg px-6 py-2.5 text-sm font-medium hover:bg-gray-700 transition-colors"
          >
            Back to Dashboard
          </a>
        </div>
      </div>
    )
  }

  const errors = !state?.success && state?.errors ? state.errors : {}

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Submit an Event</h1>
          <p className="mt-2 text-gray-600">
            Submit a market or event and earn the{' '}
            <span className="font-semibold text-amber-700">Pioneer badge</span> when approved!
          </p>
        </div>

        {!state?.success && typeof errors === 'string' && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">
            {errors}
          </div>
        )}

        <form action={formAction} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 space-y-6">
          {/* Event Name */}
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
              Event Name <span className="text-red-500">*</span>
            </label>
            <input
              id="name"
              name="name"
              type="text"
              required
              minLength={3}
              maxLength={200}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              placeholder="South Miami Farmers Market"
            />
            <FieldError errors={errors} field="name" />
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              rows={3}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 resize-none"
              placeholder="Tell vendors what makes this event special..."
            />
          </div>

          {/* Event Type + Schedule Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="eventType" className="block text-sm font-medium text-gray-700 mb-1">
                Event Type <span className="text-red-500">*</span>
              </label>
              <select
                id="eventType"
                name="eventType"
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white"
              >
                <option value="">Select...</option>
                <option value="farmers_market">Farmers Market</option>
                <option value="food_festival">Food Festival</option>
                <option value="craft_fair">Craft Fair</option>
                <option value="popup">Pop-Up</option>
                <option value="community_event">Community Event</option>
                <option value="other">Other</option>
              </select>
              <FieldError errors={errors} field="eventType" />
            </div>

            <div>
              <label htmlFor="scheduleType" className="block text-sm font-medium text-gray-700 mb-1">
                Schedule <span className="text-red-500">*</span>
              </label>
              <select
                id="scheduleType"
                name="scheduleType"
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white"
              >
                <option value="">Select...</option>
                <option value="one_time">One-Time</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Biweekly</option>
                <option value="monthly">Monthly</option>
                <option value="seasonal">Seasonal</option>
              </select>
              <FieldError errors={errors} field="scheduleType" />
            </div>
          </div>

          {/* Location */}
          <div>
            <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-1">
              Address <span className="text-red-500">*</span>
            </label>
            <input
              id="address"
              name="address"
              type="text"
              required
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              placeholder="123 Main St"
            />
            <FieldError errors={errors} field="address" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="col-span-1">
              <label htmlFor="city" className="block text-sm font-medium text-gray-700 mb-1">
                City <span className="text-red-500">*</span>
              </label>
              <input
                id="city"
                name="city"
                type="text"
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
              <FieldError errors={errors} field="city" />
            </div>
            <div>
              <label htmlFor="state" className="block text-sm font-medium text-gray-700 mb-1">
                State <span className="text-red-500">*</span>
              </label>
              <input
                id="state"
                name="state"
                type="text"
                required
                maxLength={2}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 uppercase"
                placeholder="FL"
              />
              <FieldError errors={errors} field="state" />
            </div>
            <div>
              <label htmlFor="zipCode" className="block text-sm font-medium text-gray-700 mb-1">
                ZIP Code
              </label>
              <input
                id="zipCode"
                name="zipCode"
                type="text"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
                placeholder="33101"
              />
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="startDate" className="block text-sm font-medium text-gray-700 mb-1">
                Start Date <span className="text-red-500">*</span>
              </label>
              <input
                id="startDate"
                name="startDate"
                type="date"
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
              <FieldError errors={errors} field="startDate" />
            </div>
            <div>
              <label htmlFor="endDate" className="block text-sm font-medium text-gray-700 mb-1">
                End Date
              </label>
              <input
                id="endDate"
                name="endDate"
                type="date"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
            </div>
          </div>

          {/* Times */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="startTime" className="block text-sm font-medium text-gray-700 mb-1">
                Start Time
              </label>
              <input
                id="startTime"
                name="startTime"
                type="time"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
            </div>
            <div>
              <label htmlFor="endTime" className="block text-sm font-medium text-gray-700 mb-1">
                End Time
              </label>
              <input
                id="endTime"
                name="endTime"
                type="time"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
            </div>
          </div>

          {/* Organizer */}
          <div className="border-t border-gray-100 pt-6">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Organizer Info (optional)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="organizerName" className="block text-sm font-medium text-gray-700 mb-1">
                  Name
                </label>
                <input
                  id="organizerName"
                  name="organizerName"
                  type="text"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
                />
              </div>
              <div>
                <label htmlFor="organizerEmail" className="block text-sm font-medium text-gray-700 mb-1">
                  Email
                </label>
                <input
                  id="organizerEmail"
                  name="organizerEmail"
                  type="email"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
                />
                <FieldError errors={errors} field="organizerEmail" />
              </div>
              <div>
                <label htmlFor="organizerPhone" className="block text-sm font-medium text-gray-700 mb-1">
                  Phone
                </label>
                <input
                  id="organizerPhone"
                  name="organizerPhone"
                  type="tel"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
                />
              </div>
            </div>
          </div>

          {/* Booth Fees */}
          <div className="border-t border-gray-100 pt-6">
            <h2 className="text-sm font-semibold text-gray-700 mb-4">Booth Fees (optional)</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="boothFeeMin" className="block text-sm font-medium text-gray-700 mb-1">
                  Min ($)
                </label>
                <input
                  id="boothFeeMin"
                  name="boothFeeMin"
                  type="number"
                  min={0}
                  step={0.01}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
                  placeholder="0"
                />
              </div>
              <div>
                <label htmlFor="boothFeeMax" className="block text-sm font-medium text-gray-700 mb-1">
                  Max ($)
                </label>
                <input
                  id="boothFeeMax"
                  name="boothFeeMax"
                  type="number"
                  min={0}
                  step={0.01}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
                  placeholder="500"
                />
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="border-t border-gray-100 pt-6">
            <button
              type="submit"
              disabled={isPending}
              className="w-full bg-gray-900 text-white rounded-lg px-6 py-3 text-sm font-semibold hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isPending ? 'Submitting...' : 'Submit Event for Review'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
