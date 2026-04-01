'use server'

import { auth } from '@clerk/nextjs/server'
import { z } from 'zod'
import { db, vendors, users, eq } from '@hawker/db'
import { revalidatePath } from 'next/cache'

// ---------------------------------------------------------------------------
// Validation schema
// ---------------------------------------------------------------------------

const VendorProfileSchema = z.object({
  businessName: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  productCategories: z.array(z.string()).default([]),
  travelRangeMiles: z.coerce.number().int().min(0).max(500).default(50),
  instagramUrl: z.string().url().optional().or(z.literal('')),
  homeBaseLat: z.coerce.number().optional(),
  homeBaseLng: z.coerce.number().optional(),
  isPublic: z.boolean().default(true),
  logoUrl: z.string().optional(),
})

export type VendorProfileInput = z.infer<typeof VendorProfileSchema>

export type UpsertVendorProfileResult =
  | { success: true; vendorId: string }
  | { success: false; errors: Record<string, string[]> | string }

// ---------------------------------------------------------------------------
// upsertVendorProfile — create or update vendor profile
// ---------------------------------------------------------------------------

export async function upsertVendorProfile(
  formData: FormData,
): Promise<UpsertVendorProfileResult> {
  const { userId } = await auth()
  if (!userId) {
    return { success: false, errors: 'Authentication required' }
  }

  // Collect raw values from FormData
  const raw: Record<string, unknown> = {}
  for (const [key, value] of formData.entries()) {
    if (key === 'productCategories') {
      // May be sent as JSON array string or comma-separated
      const strVal = value as string
      try {
        raw.productCategories = JSON.parse(strVal)
      } catch {
        raw.productCategories = strVal
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      }
    } else if (key === 'isPublic') {
      raw.isPublic = value === 'true' || value === 'on' || value === '1'
    } else {
      raw[key] = value
    }
  }

  // If productCategories not in formData, default to empty array
  if (!('productCategories' in raw)) {
    raw.productCategories = []
  }

  const result = VendorProfileSchema.safeParse(raw)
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

  // Look up internal user ID from Clerk userId
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, userId))
    .limit(1)

  if (!user) {
    return { success: false, errors: 'User not found' }
  }

  // Upsert vendor profile — homeBaseLat/Lng must be String() for numeric column type
  const [vendor] = await db
    .insert(vendors)
    .values({
      userId: user.id,
      businessName: data.businessName,
      description: data.description ?? null,
      productCategories: data.productCategories,
      logoUrl: data.logoUrl ?? null,
      homeBaseLat: data.homeBaseLat != null ? String(data.homeBaseLat) : null,
      homeBaseLng: data.homeBaseLng != null ? String(data.homeBaseLng) : null,
      travelRangeMiles: data.travelRangeMiles,
      instagramUrl: data.instagramUrl || null,
      isPublic: data.isPublic,
    })
    .onConflictDoUpdate({
      target: vendors.userId,
      set: {
        businessName: data.businessName,
        description: data.description ?? null,
        productCategories: data.productCategories,
        logoUrl: data.logoUrl ?? null,
        homeBaseLat: data.homeBaseLat != null ? String(data.homeBaseLat) : null,
        homeBaseLng: data.homeBaseLng != null ? String(data.homeBaseLng) : null,
        travelRangeMiles: data.travelRangeMiles,
        instagramUrl: data.instagramUrl || null,
        isPublic: data.isPublic,
        updatedAt: new Date(),
      },
    })
    .returning({ id: vendors.id })

  revalidatePath('/vendor/profile')
  revalidatePath(`/vendors/${vendor.id}`)

  return { success: true, vendorId: vendor.id }
}

// ---------------------------------------------------------------------------
// saveLogoKey — persist R2 object key as vendor's logoUrl
// ---------------------------------------------------------------------------

export type SaveLogoKeyResult =
  | { success: true }
  | { success: false; error: string }

export async function saveLogoKey(key: string): Promise<SaveLogoKeyResult> {
  const { userId } = await auth()
  if (!userId) {
    return { success: false, error: 'Authentication required' }
  }

  // Look up internal user ID from Clerk userId
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, userId))
    .limit(1)

  if (!user) {
    return { success: false, error: 'User not found' }
  }

  await db
    .update(vendors)
    .set({ logoUrl: key, updatedAt: new Date() })
    .where(eq(vendors.userId, user.id))

  revalidatePath('/vendor/profile')

  return { success: true }
}

// ---------------------------------------------------------------------------
// getVendorProfile — load current authenticated vendor's profile
// ---------------------------------------------------------------------------

export async function getVendorProfile() {
  const { userId } = await auth()
  if (!userId) return null

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, userId))
    .limit(1)

  if (!user) return null

  const [vendor] = await db
    .select()
    .from(vendors)
    .where(eq(vendors.userId, user.id))
    .limit(1)

  return vendor ?? null
}
