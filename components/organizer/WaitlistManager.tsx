'use client'

import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { ApplicationCardApplication } from './ApplicationCard'

interface WaitlistManagerProps {
  applications: ApplicationCardApplication[]
  onReorder: (orderedIds: string[]) => void
}

export function WaitlistManager({ applications, onReorder }: WaitlistManagerProps) {
  const sensors = useSensors(useSensor(PointerSensor))

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = applications.findIndex((a) => a.id === active.id)
    const newIndex = applications.findIndex((a) => a.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return

    const reordered = arrayMove(applications, oldIndex, newIndex)
    onReorder(reordered.map((a) => a.id))
  }

  if (applications.length === 0) {
    return (
      <p className="text-sm text-gray-500 py-6 text-center">No waitlisted applications</p>
    )
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <SortableContext
        items={applications.map((a) => a.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-2">
          {applications.map((application, index) => (
            <SortableWaitlistItem
              key={application.id}
              application={application}
              position={index + 1}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}

// ─── Sortable Item ────────────────────────────────────────────────────────────

interface SortableWaitlistItemProps {
  application: ApplicationCardApplication
  position: number
}

function SortableWaitlistItem({ application, position }: SortableWaitlistItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: application.id,
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="bg-white border border-gray-200 rounded-lg p-4 flex items-center gap-3"
    >
      {/* Drag handle */}
      <div
        {...attributes}
        {...listeners}
        className="shrink-0 cursor-grab active:cursor-grabbing p-1 text-gray-400 hover:text-gray-600"
        aria-label="Drag to reorder"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <circle cx="5" cy="4" r="1.5" />
          <circle cx="11" cy="4" r="1.5" />
          <circle cx="5" cy="8" r="1.5" />
          <circle cx="11" cy="8" r="1.5" />
          <circle cx="5" cy="12" r="1.5" />
          <circle cx="11" cy="12" r="1.5" />
        </svg>
      </div>

      {/* Position badge */}
      <span className="shrink-0 w-7 h-7 rounded-full bg-orange-100 text-orange-700 text-xs font-bold flex items-center justify-center">
        {position}
      </span>

      {/* Vendor info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">{application.businessName}</p>
        {application.description && (
          <p className="text-xs text-gray-500 truncate">
            {application.description.length > 80
              ? application.description.slice(0, 80) + '...'
              : application.description}
          </p>
        )}
      </div>
    </div>
  )
}
