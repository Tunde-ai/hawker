'use server'

import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import { db, vendors, vendorDocuments, users, eq, and, desc } from '@hawker/db'
import { revalidatePath } from 'next/cache'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DocumentResult =
  | { success: true; documents: Awaited<ReturnType<typeof getDocuments>> }
  | { success: false; error: string }

export type AddDocumentResult =
  | { success: true; document: { id: string } }
  | { success: false; errors: Record<string, string[]> | string }

export type DeleteDocumentResult =
  | { success: true }
  | { success: false; error: string }

// ---------------------------------------------------------------------------
// Validation schema
// ---------------------------------------------------------------------------

const AddDocumentSchema = z.object({
  documentType: z.enum(['insurance', 'permit', 'health_certificate', 'other']),
  label: z.string().min(1).max(200),
  r2Key: z.string().min(1),
  expiresAt: z.string().optional(),
})

// ---------------------------------------------------------------------------
// Helper: resolve authenticated vendor
// ---------------------------------------------------------------------------

async function getAuthenticatedVendor() {
  const { userId } = await auth()
  if (!userId) return null

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, userId))
    .limit(1)

  if (!user) return null

  const [vendor] = await db
    .select({ id: vendors.id })
    .from(vendors)
    .where(eq(vendors.userId, user.id))
    .limit(1)

  return vendor ?? null
}

// ---------------------------------------------------------------------------
// getDocuments — list compliance docs for authenticated vendor
// ---------------------------------------------------------------------------

export async function getDocuments() {
  const vendor = await getAuthenticatedVendor()
  if (!vendor) return []

  const docs = await db
    .select()
    .from(vendorDocuments)
    .where(eq(vendorDocuments.vendorId, vendor.id))
    .orderBy(desc(vendorDocuments.createdAt))

  return docs
}

// ---------------------------------------------------------------------------
// addDocument — insert a compliance document record
// ---------------------------------------------------------------------------

export async function addDocument(formData: FormData): Promise<AddDocumentResult> {
  const { userId } = await auth()
  if (!userId) {
    return { success: false, errors: 'Authentication required' }
  }

  const vendor = await getAuthenticatedVendor()
  if (!vendor) {
    return { success: false, errors: 'Vendor profile not found' }
  }

  const raw = {
    documentType: formData.get('documentType'),
    label: formData.get('label'),
    r2Key: formData.get('r2Key'),
    expiresAt: formData.get('expiresAt') || undefined,
  }

  const result = AddDocumentSchema.safeParse(raw)
  if (!result.success) {
    const fieldErrors: Record<string, string[]> = {}
    for (const issue of result.error.issues) {
      const path = issue.path.join('.')
      if (!fieldErrors[path]) fieldErrors[path] = []
      fieldErrors[path].push(issue.message)
    }
    return { success: false, errors: fieldErrors }
  }

  const data = result.data

  const [document] = await db
    .insert(vendorDocuments)
    .values({
      vendorId: vendor.id,
      documentType: data.documentType,
      label: data.label,
      r2Key: data.r2Key,
      expiresAt: data.expiresAt ?? null,
      isVerified: false,
    })
    .returning({ id: vendorDocuments.id })

  revalidatePath('/vendor/compliance')

  return { success: true, document }
}

// ---------------------------------------------------------------------------
// deleteDocument — remove a compliance document (does not delete R2 object)
// ---------------------------------------------------------------------------

export async function deleteDocument(documentId: string): Promise<DeleteDocumentResult> {
  const { userId } = await auth()
  if (!userId) {
    return { success: false, error: 'Authentication required' }
  }

  const vendor = await getAuthenticatedVendor()
  if (!vendor) {
    return { success: false, error: 'Vendor profile not found' }
  }

  // Verify document belongs to this vendor before deleting
  const deleted = await db
    .delete(vendorDocuments)
    .where(
      and(
        eq(vendorDocuments.id, documentId),
        eq(vendorDocuments.vendorId, vendor.id)
      )
    )
    .returning({ id: vendorDocuments.id })

  if (deleted.length === 0) {
    return { success: false, error: 'Document not found or access denied' }
  }

  revalidatePath('/vendor/compliance')

  return { success: true }
}
