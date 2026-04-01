'use client'

import { useOptimistic, useTransition } from 'react'
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { useDraggable, useDroppable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BoothData {
  id: string
  label: string
  row: number
  col: number
  vendorId: string | null
  status: string
  vendorBusinessName: string | null
  vendorLogoUrl: string | null
}

export interface UnassignedVendor {
  id: string
  businessName: string
  logoUrl: string | null
}

interface BoothMapProps {
  booths: BoothData[]
  unassignedVendors: UnassignedVendor[]
  onAssign: (vendorId: string, boothId: string) => void
  onUnassign: (boothId: string) => void
}

// ─── DraggableVendorCard ──────────────────────────────────────────────────────

function DraggableVendorCard({ vendor }: { vendor: UnassignedVendor }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: vendor.id,
  })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={[
        'flex items-center gap-2 p-2 rounded border bg-white cursor-grab active:cursor-grabbing',
        'shadow-sm border-gray-200 hover:border-blue-400 transition-colors',
        isDragging ? 'opacity-50 shadow-lg z-50' : '',
      ].join(' ')}
      {...listeners}
      {...attributes}
    >
      {vendor.logoUrl && (
        <img
          src={vendor.logoUrl}
          alt={vendor.businessName}
          className="w-8 h-8 rounded-full object-cover flex-shrink-0"
        />
      )}
      <span className="text-sm font-medium text-gray-800 truncate">{vendor.businessName}</span>
    </div>
  )
}

// ─── DroppableBooth ───────────────────────────────────────────────────────────

function DroppableBooth({
  booth,
  onUnassign,
}: {
  booth: BoothData
  onUnassign: (boothId: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: booth.id,
    disabled: booth.vendorId !== null, // only allow drops onto empty booths
  })

  const isAssigned = booth.vendorId !== null

  return (
    <div
      ref={setNodeRef}
      className={[
        'relative flex flex-col items-center justify-center rounded border-2 min-h-[80px] p-2 transition-colors text-center',
        isAssigned
          ? 'bg-green-50 border-green-400'
          : isOver
            ? 'bg-blue-50 border-blue-400'
            : 'bg-gray-50 border-gray-200 hover:border-blue-200',
      ].join(' ')}
    >
      {/* Booth label */}
      <span className="text-xs font-bold text-gray-500 mb-1">{booth.label}</span>

      {isAssigned ? (
        <div className="flex flex-col items-center gap-1 w-full">
          <span className="text-xs font-medium text-gray-700 truncate w-full text-center">
            {booth.vendorBusinessName}
          </span>
          <button
            onClick={() => onUnassign(booth.id)}
            className="text-xs text-red-500 hover:text-red-700 font-medium"
            title="Remove vendor from booth"
          >
            ×
          </button>
        </div>
      ) : (
        <span className="text-xs text-gray-400">
          {isOver ? 'Drop here' : 'Empty'}
        </span>
      )}
    </div>
  )
}

// ─── BoothMap ─────────────────────────────────────────────────────────────────

export default function BoothMap({
  booths: initialBooths,
  unassignedVendors,
  onAssign,
  onUnassign,
}: BoothMapProps) {
  const [, startTransition] = useTransition()

  const [optimisticBooths, updateOptimisticBooths] = useOptimistic(
    initialBooths,
    (state: BoothData[], action: { type: 'assign'; boothId: string; vendor: UnassignedVendor | null } | { type: 'unassign'; boothId: string }) => {
      if (action.type === 'assign' && action.vendor) {
        return state.map((b) =>
          b.id === action.boothId
            ? {
                ...b,
                vendorId: action.vendor!.id,
                status: 'assigned',
                vendorBusinessName: action.vendor!.businessName,
                vendorLogoUrl: action.vendor!.logoUrl,
              }
            : b,
        )
      }
      if (action.type === 'unassign') {
        return state.map((b) =>
          b.id === action.boothId
            ? { ...b, vendorId: null, status: 'available', vendorBusinessName: null, vendorLogoUrl: null }
            : b,
        )
      }
      return state
    },
  )

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // require 8px of movement before drag starts (prevents accidental drags on click)
      },
    }),
  )

  // Compute the grid columns count from max col value
  const maxCol = optimisticBooths.reduce((max, b) => Math.max(max, b.col), 0)
  const gridCols = maxCol + 1

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event

    // Nothing to do if dropped outside a droppable
    if (!over) return

    const vendorId = active.id as string
    const boothId = over.id as string

    // Find the target booth
    const targetBooth = optimisticBooths.find((b) => b.id === boothId)
    if (!targetBooth) return

    // Only assign to empty booths
    if (targetBooth.vendorId !== null) return

    // Find the vendor being dragged
    const vendor = unassignedVendors.find((v) => v.id === vendorId)
    if (!vendor) return

    // Apply optimistic update + call server action
    startTransition(() => {
      updateOptimisticBooths({ type: 'assign', boothId, vendor })
      onAssign(vendorId, boothId)
    })
  }

  function handleUnassign(boothId: string) {
    startTransition(() => {
      updateOptimisticBooths({ type: 'unassign', boothId })
      onUnassign(boothId)
    })
  }

  // Filter out vendors already assigned to a booth (use optimistic state for consistency)
  const assignedVendorIds = new Set(
    optimisticBooths.filter((b) => b.vendorId !== null).map((b) => b.vendorId as string),
  )
  const visibleUnassigned = unassignedVendors.filter((v) => !assignedVendorIds.has(v.id))

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex gap-6">
        {/* Left pane: Unassigned vendors */}
        <div className="w-56 flex-shrink-0">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            Unassigned Vendors ({visibleUnassigned.length})
          </h3>
          <div className="flex flex-col gap-2">
            {visibleUnassigned.length === 0 ? (
              <p className="text-xs text-gray-400 italic">All vendors assigned</p>
            ) : (
              visibleUnassigned.map((vendor) => (
                <DraggableVendorCard key={vendor.id} vendor={vendor} />
              ))
            )}
          </div>
        </div>

        {/* Right pane: Booth grid */}
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">
            Booth Layout
          </h3>
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(80px, 1fr))` }}
          >
            {optimisticBooths.map((booth) => (
              <DroppableBooth
                key={booth.id}
                booth={booth}
                onUnassign={handleUnassign}
              />
            ))}
          </div>
        </div>
      </div>
    </DndContext>
  )
}
