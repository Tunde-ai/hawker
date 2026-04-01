interface EventCardProps {
  name: string
  eventType: string
  city: string
  state: string
  startDate: string
}

const TYPE_COLORS: Record<string, string> = {
  farmers_market: 'bg-green-100 text-green-700',
  food_festival: 'bg-orange-100 text-orange-700',
  pop_up: 'bg-blue-100 text-blue-700',
  craft_fair: 'bg-pink-100 text-pink-700',
  flea_market: 'bg-yellow-100 text-yellow-700',
}

function formatDate(dateStr: string): string {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  if (isNaN(date.getTime())) return dateStr
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatType(type: string): string {
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export default function EventCard({ name, eventType, city, state, startDate }: EventCardProps) {
  const badgeClass = TYPE_COLORS[eventType] ?? 'bg-gray-100 text-gray-700'

  return (
    <div className="p-3 max-w-xs">
      <p className="font-semibold text-gray-900 leading-tight mb-1">{name}</p>
      <span className={`inline-block text-xs px-2 py-0.5 rounded-full font-medium mb-2 ${badgeClass}`}>
        {formatType(eventType)}
      </span>
      <p className="text-gray-600 text-sm">{city}, {state}</p>
      {startDate && (
        <p className="text-gray-500 text-sm mt-0.5">{formatDate(startDate)}</p>
      )}
    </div>
  )
}
