import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { db, savedSearches, eq, and } from '@hawker/db'

// GET /api/saved-searches
// Returns all saved searches for the authenticated user.
export async function GET() {
  const { userId } = await auth()

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const results = await db
    .select()
    .from(savedSearches)
    .where(eq(savedSearches.userId, userId))
    .orderBy(savedSearches.createdAt)

  return NextResponse.json(results)
}

// POST /api/saved-searches
// Creates a new saved search for the authenticated user.
// Body: { name: string, algoliaParams: object }
export async function POST(req: NextRequest) {
  const { userId } = await auth()

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { name, algoliaParams } = body as { name?: string; algoliaParams?: unknown }

  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return NextResponse.json({ error: 'name is required and must be a non-empty string' }, { status: 400 })
  }

  if (!algoliaParams || typeof algoliaParams !== 'object' || Array.isArray(algoliaParams)) {
    return NextResponse.json({ error: 'algoliaParams is required and must be an object' }, { status: 400 })
  }

  const [created] = await db
    .insert(savedSearches)
    .values({
      userId,
      name: name.trim(),
      algoliaParams,
    })
    .returning()

  return NextResponse.json(created, { status: 201 })
}

// DELETE /api/saved-searches?id=<uuid>
// Deletes a saved search by ID, only if it belongs to the authenticated user.
export async function DELETE(req: NextRequest) {
  const { userId } = await auth()

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const id = req.nextUrl.searchParams.get('id')

  if (!id) {
    return NextResponse.json({ error: 'id query parameter is required' }, { status: 400 })
  }

  await db
    .delete(savedSearches)
    .where(and(eq(savedSearches.id, id), eq(savedSearches.userId, userId)))

  return NextResponse.json({ success: true })
}
